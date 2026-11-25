import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import {
  createAdminFoodApi,
  CsvImportPreviewResponse,
  deleteAdminFoodApi,
  downloadAdminFoodsCsv,
  evaluateMacroSanity,
  fetchAdminFoods,
  importAdminFoodsCsv,
  toggleAdminFoodVisibility,
  updateAdminFoodApi,
} from '../../services/adminApi';
import {
  DietPreference,
  IngredientCategory,
  IngredientItem,
  MealType,
  VietnameseFood,
} from '../../types/nutrition';
import { FoodThumbnail } from '../FoodThumbnail';

interface AdminFoodsTabProps {
  user: User;
  role: 'admin' | 'editor';
  quickEditRequest?: { foodId: string; reportId?: string } | null;
  onClearQuickEdit?: () => void;
  onCatalogMutated: () => Promise<void>;
}

const MEAL_TYPE_OPTIONS: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Bữa sáng' },
  { id: 'lunch', label: 'Bữa trưa' },
  { id: 'dinner', label: 'Bữa tối' },
  { id: 'snack', label: 'Bữa phụ' },
];

const DIET_OPTIONS: { id: DietPreference; label: string }[] = [
  { id: 'high-protein', label: 'Giàu đạm' },
  { id: 'low-carb', label: 'Ít tinh bột' },
  { id: 'vegetarian', label: 'Ăn chay' },
  { id: 'vegan', label: 'Thuần chay' },
  { id: 'gluten-free', label: 'Không gluten' },
  { id: 'dairy-free', label: 'Không sữa' },
];

const TAG_OPTIONS: {
  id: 'high-protein' | 'balanced' | 'low-fat' | 'quick';
  label: string;
}[] = [
  { id: 'high-protein', label: 'Giàu đạm' },
  { id: 'balanced', label: 'Cân bằng' },
  { id: 'low-fat', label: 'Ít béo' },
  { id: 'quick', label: 'Nhanh gọn' },
];

const INGREDIENT_CATEGORIES: IngredientCategory[] = [
  'Thịt & Cá',
  'Trứng & Sữa',
  'Tinh bột & Hạt',
  'Rau củ & Trái cây',
  'Gia vị & Khác',
];

function createEmptyFoodDraft(): Partial<VietnameseFood> {
  return {
    id: '',
    name: '',
    shortDesc: '',
    imageUrl: '',
    servingLabel: '1 phần',
    servingGrams: 300,
    calories: 400,
    protein: 28,
    carbs: 45,
    fat: 12,
    mealTypes: ['lunch', 'dinner'],
    tags: ['balanced'],
    dietFlags: [],
    allergens: [],
    ingredients: [
      {
        name: 'Nguyên liệu chính',
        amount: 150,
        unit: 'g',
        category: 'Thịt & Cá',
      },
    ],
    recipeSteps: ['Sơ chế nguyên liệu và chế biến vừa ăn.'],
    source: 'Bếp Macro',
    verificationStatus: 'estimated',
    hidden: false,
  };
}

export const AdminFoodsTab: React.FC<AdminFoodsTabProps> = ({
  user,
  role,
  quickEditRequest,
  onClearQuickEdit,
  onCatalogMutated,
}) => {
  const [items, setItems] = useState<VietnameseFood[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'estimated'>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'visible' | 'hidden'>('all');

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<VietnameseFood>>(createEmptyFoodDraft);
  const [allergensInput, setAllergensInput] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [resolveOpenReports, setResolveOpenReports] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<VietnameseFood | null>(null);
  const [deleting, setDeleting] = useState(false);

  // CSV Import modal
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvPreview, setCsvPreview] = useState<CsvImportPreviewResponse | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const csvFileRef = useRef<HTMLInputElement | null>(null);

  const loadFoods = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminFoods(user, {
        search: search.trim() || undefined,
        status: statusFilter,
        visibility: visibilityFilter,
        page,
        pageSize: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải danh sách món ăn.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, search, statusFilter, visibilityFilter, page]);

  useEffect(() => {
    void loadFoods();
  }, [loadFoods]);

  const openEditorForFood = useCallback(
    (food: VietnameseFood, autoResolve: boolean) => {
      setEditingId(food.id);
      setDraft({ ...food });
      setAllergensInput((food.allergens || []).join(', '));
      setIngredientsText(
        (food.ingredients || [])
          .map((ing) => `${ing.name} | ${ing.amount} | ${ing.unit} | ${ing.category}`)
          .join('\n')
      );
      setStepsText((food.recipeSteps || []).join('\n'));
      setResolveOpenReports(autoResolve);
      setEditorOpen(true);
    },
    []
  );

  // Handle "Sửa món ngay" jump from Food Reports Queue
  useEffect(() => {
    if (!quickEditRequest?.foodId) return;
    let cancelled = false;
    const locateAndOpen = async () => {
      const localMatch = items.find((f) => f.id === quickEditRequest.foodId);
      if (localMatch) {
        openEditorForFood(localMatch, true);
        onClearQuickEdit?.();
        return;
      }
      try {
        const res = await fetchAdminFoods(user, {
          search: quickEditRequest.foodId,
          status: 'all',
          visibility: 'all',
          page: 1,
          pageSize: 50,
        });
        if (cancelled) return;
        const found = res.items.find((f) => f.id === quickEditRequest.foodId);
        if (found) {
          openEditorForFood(found, true);
        } else {
          setError(`Không tìm thấy món "${quickEditRequest.foodId}" trong kho.`);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Không thể mở món cần sửa.'
          );
        }
      } finally {
        if (!cancelled) onClearQuickEdit?.();
      }
    };
    void locateAndOpen();
    return () => {
      cancelled = true;
    };
  }, [quickEditRequest, items, user, openEditorForFood, onClearQuickEdit]);

  const openCreateModal = () => {
    const empty = createEmptyFoodDraft();
    setEditingId(null);
    setDraft(empty);
    setAllergensInput('');
    setIngredientsText('Nguyên liệu chính | 150 | g | Thịt & Cá');
    setStepsText('Sơ chế nguyên liệu và chế biến vừa ăn.');
    setResolveOpenReports(false);
    setEditorOpen(true);
  };

  const liveSanity = useMemo(
    () =>
      evaluateMacroSanity({
        calories: Number(draft.calories || 0),
        protein: Number(draft.protein || 0),
        carbs: Number(draft.carbs || 0),
        fat: Number(draft.fat || 0),
      }),
    [draft.calories, draft.protein, draft.carbs, draft.fat]
  );

  const parseIngredientsLines = (text: string): IngredientItem[] => {
    const rows = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: IngredientItem[] = [];
    for (const row of rows) {
      const [nameRaw, amountRaw, unitRaw, catRaw] = row
        .split('|')
        .map((s) => s.trim());
      if (!nameRaw) continue;
      const category = INGREDIENT_CATEGORIES.includes(catRaw as IngredientCategory)
        ? (catRaw as IngredientCategory)
        : 'Gia vị & Khác';
      parsed.push({
        name: nameRaw,
        amount: Math.max(0, Number(amountRaw) || 100),
        unit: unitRaw || 'g',
        category,
      });
    }
    return parsed;
  };

  const handleSaveFood = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload: Partial<VietnameseFood> & { resolveOpenReports?: boolean } = {
        ...draft,
        calories: Math.max(0, Math.round(Number(draft.calories || 0))),
        protein: Math.max(0, Math.round(Number(draft.protein || 0))),
        carbs: Math.max(0, Math.round(Number(draft.carbs || 0))),
        fat: Math.max(0, Math.round(Number(draft.fat || 0))),
        servingGrams: Math.max(10, Math.round(Number(draft.servingGrams || 100))),
        allergens: allergensInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        ingredients: parseIngredientsLines(ingredientsText),
        recipeSteps: stepsText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editingId) {
        const res = await updateAdminFoodApi(user, editingId, {
          ...payload,
          resolveOpenReports,
        });
        setNotice(
          res.autoResolvedCount > 0
            ? `Đã lưu món "${res.item.name}" và tự động đóng ${res.autoResolvedCount} báo cáo đang mở.`
            : `Đã cập nhật món "${res.item.name}".`
        );
      } else {
        const res = await createAdminFoodApi(user, payload);
        setNotice(`Đã thêm món mới "${res.item.name}" vào kho dữ liệu.`);
      }

      setEditorOpen(false);
      await Promise.all([loadFoods(), onCatalogMutated()]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu thông tin món ăn.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (food: VietnameseFood) => {
    setError('');
    try {
      const res = await toggleAdminFoodVisibility(user, food.id, !food.hidden);
      setItems((prev) => prev.map((x) => (x.id === res.item.id ? res.item : x)));
      setNotice(
        res.item.hidden
          ? `Đã ẩn món "${res.item.name}" khỏi thư viện người dùng.`
          : `Đã hiển thị lại món "${res.item.name}".`
      );
      await onCatalogMutated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể đổi trạng thái hiển thị.'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteAdminFoodApi(user, deleteTarget.id);
      setNotice(`Đã xóa món "${deleteTarget.name}" khỏi kho.`);
      setDeleteTarget(null);
      await Promise.all([loadFoods(), onCatalogMutated()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa món ăn.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    setError('');
    try {
      await downloadAdminFoodsCsv(user);
      setNotice('Đã xuất tệp CSV danh mục món ăn.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất CSV.');
    }
  };

  const handleCsvFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setCsvPreview(null);
  };

  const handleCsvDryRun = async () => {
    if (!csvText.trim()) return;
    setCsvBusy(true);
    setError('');
    try {
      const preview = await importAdminFoodsCsv(user, csvText, true);
      setCsvPreview(preview);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể kiểm tra tệp CSV.'
      );
    } finally {
      setCsvBusy(false);
    }
  };

  const handleCsvCommit = async () => {
    if (!csvText.trim()) return;
    setCsvBusy(true);
    setError('');
    try {
      const result = await importAdminFoodsCsv(user, csvText, false);
      setCsvOpen(false);
      setCsvText('');
      setCsvPreview(null);
      setNotice(
        `Đã nhập CSV thành công: thêm mới ${result.createdCount || 0} món, cập nhật ${result.updatedCount || 0} món.`
      );
      await Promise.all([loadFoods(), onCatalogMutated()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể nhập CSV.');
    } finally {
      setCsvBusy(false);
    }
  };

  const toggleArrayField = <T extends string>(
    field: 'mealTypes' | 'tags' | 'dietFlags',
    val: T
  ) => {
    setDraft((prev) => {
      const current = (prev[field] as T[] | undefined) || [];
      const exists = current.includes(val);
      return {
        ...prev,
        [field]: exists ? current.filter((x) => x !== val) : [...current, val],
      };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Kho món ăn Việt ({total} món)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Thêm, sửa, ẩn/hiện món, kiểm tra sai lệch calo (4P + 4C + 9F) và nhập/xuất CSV
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setCsvPreview(null);
              setCsvOpen(true);
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Nhập CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D3D] px-3.5 text-xs font-semibold text-white hover:bg-[#e54233] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm món
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice('')} className="underline">
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên món, mã ID hoặc nguồn..."
            className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 pl-9 pr-3 text-xs text-[#14213D] dark:text-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'verified' | 'estimated');
            setPage(1);
          }}
          aria-label="Lọc trạng thái kiểm chứng"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
        >
          <option value="all">Mọi độ tin cậy</option>
          <option value="verified">Đã kiểm chứng</option>
          <option value="estimated">Ước tính</option>
        </select>

        <select
          value={visibilityFilter}
          onChange={(e) => {
            setVisibilityFilter(e.target.value as 'all' | 'visible' | 'hidden');
            setPage(1);
          }}
          aria-label="Lọc hiển thị"
          className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
        >
          <option value="all">Đang hiện & Đang ẩn</option>
          <option value="visible">Đang hiển thị</option>
          <option value="hidden">Đã ẩn</option>
        </select>

        <button
          type="button"
          onClick={() => void loadFoods()}
          className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Utensils className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-[#14213D] dark:text-white">
              Không tìm thấy món ăn nào phù hợp
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D3D] px-4 text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm món đầu tiên
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3 font-semibold">Món ăn</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Calo</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Đạm</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Bột</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Béo</th>
                  <th className="py-2.5 px-3 font-semibold">Nguồn & Trạng thái</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((food) => {
                  const sanity = evaluateMacroSanity(food);
                  return (
                    <tr
                      key={food.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                        food.hidden ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-11 h-9 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                            <FoodThumbnail src={food.imageUrl} alt={food.name} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#14213D] dark:text-white truncate max-w-[220px]">
                              {food.name}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {food.servingLabel} ({food.servingGrams}g) ·{' '}
                              <span className="font-mono">{food.id}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums text-[#FF4D3D]">
                        {food.calories}
                        {sanity.hasWarning && (
                          <span
                            title={sanity.message}
                            className="ml-1 inline-block text-amber-600"
                          >
                            ⚠
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[#2F6BFF]">
                        {food.protein}g
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[#FFA400]">
                        {food.carbs}g
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[#19B37A]">
                        {food.fat}g
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#14213D] dark:text-slate-200">
                          {food.source || 'Bếp Macro'}
                        </div>
                        <div className="text-[11px]">
                          <span
                            className={
                              food.verificationStatus === 'verified'
                                ? 'text-[#16A34A] font-semibold'
                                : 'text-[#D97706] font-semibold'
                            }
                          >
                            {food.verificationStatus === 'verified'
                              ? 'Đã kiểm chứng'
                              : 'Ước tính'}
                          </span>
                          {food.hidden && (
                            <span className="ml-1.5 text-red-600 font-semibold">
                              · Đang ẩn
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => openEditorForFood(food, false)}
                          className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3 h-3" />
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleVisibility(food)}
                          className="min-h-[32px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {food.hidden ? (
                            <>
                              <Eye className="w-3 h-3" />
                              Hiện
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              Ẩn
                            </>
                          )}
                        </button>
                        {role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(food)}
                            aria-label={`Xóa ${food.name}`}
                            className="min-h-[32px] inline-flex items-center justify-center px-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span>
              Trang {page} / {totalPages} (Tổng {total} món)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[32px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold disabled:opacity-40"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-[32px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Food Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveFood(e)}
            className="max-w-3xl w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  {editingId ? `Chỉnh sửa món ăn (${editingId})` : 'Thêm món ăn mới'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mọi thay đổi được ghi vào nhật ký kiểm toán và cập nhật sang kho món người dùng
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Tên món ăn *
                </label>
                <input
                  type="text"
                  required
                  value={draft.name || ''}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mã ID (tự tạo nếu để trống)
                </label>
                <input
                  type="text"
                  disabled={Boolean(editingId)}
                  value={draft.id || ''}
                  onChange={(e) => setDraft({ ...draft, id: e.target.value })}
                  placeholder="vd: com-ga-luoc"
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-mono disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mô tả ngắn
                </label>
                <input
                  type="text"
                  value={draft.shortDesc || ''}
                  onChange={(e) => setDraft({ ...draft, shortDesc: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  URL ảnh món ăn
                </label>
                <input
                  type="text"
                  value={draft.imageUrl || ''}
                  onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                  placeholder="/images/foods/..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Đơn vị khẩu phần *
                </label>
                <input
                  type="text"
                  required
                  value={draft.servingLabel || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, servingLabel: e.target.value })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Gam (g) *
                </label>
                <input
                  type="number"
                  min={10}
                  max={3000}
                  required
                  value={draft.servingGrams ?? 0}
                  onChange={(e) =>
                    setDraft({ ...draft, servingGrams: Number(e.target.value) })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-display text-lg font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#FF4D3D] mb-1">
                  Calo *
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  required
                  value={draft.calories ?? 0}
                  onChange={(e) =>
                    setDraft({ ...draft, calories: Number(e.target.value) })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-display text-lg font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2F6BFF] mb-1">
                  Đạm (g) *
                </label>
                <input
                  type="number"
                  min={0}
                  max={400}
                  required
                  value={draft.protein ?? 0}
                  onChange={(e) =>
                    setDraft({ ...draft, protein: Number(e.target.value) })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-display text-lg font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#FFA400] mb-1">
                  Bột (g) *
                </label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  required
                  value={draft.carbs ?? 0}
                  onChange={(e) =>
                    setDraft({ ...draft, carbs: Number(e.target.value) })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-display text-lg font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#19B37A] mb-1">
                  Béo (g) *
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  required
                  value={draft.fat ?? 0}
                  onChange={(e) =>
                    setDraft({ ...draft, fat: Number(e.target.value) })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-display text-lg font-bold tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nguồn tham chiếu
                </label>
                <input
                  type="text"
                  value={draft.source || ''}
                  onChange={(e) => setDraft({ ...draft, source: e.target.value })}
                  placeholder="Viện Dinh Dưỡng VN / USDA"
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Trạng thái kiểm chứng
                </label>
                <select
                  value={draft.verificationStatus || 'estimated'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      verificationStatus: e.target.value as 'verified' | 'estimated',
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold"
                >
                  <option value="verified">Đã kiểm chứng</option>
                  <option value="estimated">Ước tính</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.hidden)}
                    onChange={(e) =>
                      setDraft({ ...draft, hidden: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-[#FF4D3D]"
                  />
                  Ẩn món này
                </label>
              </div>
            </div>

            {/* Live Macro Calorie Sanity Warning */}
            {liveSanity.hasWarning ? (
              <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706] mt-0.5" />
                <div>
                  <strong>Cảnh báo kiểm tra chéo (4P + 4C + 9F):</strong>{' '}
                  {liveSanity.message}
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-[#16A34A] tabular-nums">
                Kiểm tra chéo 4P + 4C + 9F = {liveSanity.expectedKcal} kcal (khớp mức sai số cho phép).
              </div>
            )}

            {/* Checkboxes: Meal Types, Tags, Diet Flags */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="font-semibold text-[#14213D] dark:text-white">
                  Bữa phù hợp
                </div>
                {MEAL_TYPE_OPTIONS.map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(draft.mealTypes || []).includes(opt.id)}
                      onChange={() => toggleArrayField('mealTypes', opt.id)}
                      className="h-3.5 w-3.5 accent-[#FF4D3D]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="font-semibold text-[#14213D] dark:text-white">
                  Nhóm dinh dưỡng
                </div>
                {TAG_OPTIONS.map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(draft.tags || []).includes(opt.id)}
                      onChange={() => toggleArrayField('tags', opt.id)}
                      className="h-3.5 w-3.5 accent-[#2F6BFF]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="font-semibold text-[#14213D] dark:text-white">
                  Chế độ ăn hỗ trợ
                </div>
                {DIET_OPTIONS.map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(draft.dietFlags || []).includes(opt.id)}
                      onChange={() => toggleArrayField('dietFlags', opt.id)}
                      className="h-3.5 w-3.5 accent-[#19B37A]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Chất gây dị ứng (phân cách bằng dấu phẩy, vd: hải sản, trứng, đậu phộng)
              </label>
              <input
                type="text"
                value={allergensInput}
                onChange={(e) => setAllergensInput(e.target.value)}
                className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nguyên liệu (mỗi dòng: Tên | Số lượng | Đơn vị | Nhóm)
                </label>
                <textarea
                  rows={4}
                  value={ingredientsText}
                  onChange={(e) => setIngredientsText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 p-2.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Các bước chế biến (mỗi bước một dòng)
                </label>
                <textarea
                  rows={4}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 p-2.5 text-xs"
                />
              </div>
            </div>

            {editingId && (
              <label className="flex items-center gap-2 text-xs font-semibold text-[#14213D] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resolveOpenReports}
                  onChange={(e) => setResolveOpenReports(e.target.checked)}
                  className="h-4 w-4 accent-[#16A34A]"
                />
                Tự động đóng các báo cáo &ldquo;Số liệu sai&rdquo; đang mở của món này sau khi lưu
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] rounded-xl bg-[#FF4D3D] text-white px-5 text-xs font-semibold hover:bg-[#e54233] disabled:opacity-60"
              >
                {saving ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : 'Tạo món ăn'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
              Xác nhận xóa món ăn?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Bạn sắp xóa món <strong>{deleteTarget.name}</strong> ({deleteTarget.id}) khỏi kho. Nếu chỉ muốn ngừng gợi ý cho người dùng mới, hãy dùng nút <strong>Ẩn</strong> để tránh ảnh hưởng nhật ký cũ.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[38px] rounded-xl bg-red-600 text-white px-4 text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal with Dry-run Validation */}
      {csvOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
                  Nhập danh sách món ăn từ CSV
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bước 1: Kiểm tra trước (dry-run) để phát hiện lỗi dòng và cảnh báo sai lệch macro · Bước 2: Xác nhận nhập
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCsvOpen(false)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleCsvFileSelected(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvFileRef.current?.click()}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                Chọn tệp .csv
              </button>
              <span className="text-[11px] text-slate-500">
                Cột hỗ trợ: id, name, shortDesc, servingLabel, servingGrams, calories, protein, carbs, fat, mealTypes, tags, dietFlags, allergens, source, verificationStatus, hidden
              </span>
            </div>

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setCsvPreview(null);
              }}
              placeholder="id,name,servingLabel,servingGrams,calories,protein,carbs,fat,source,verificationStatus"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 p-3 text-xs font-mono"
            />

            {csvPreview && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 text-xs font-semibold flex items-center justify-between tabular-nums">
                  <span>
                    Kết quả kiểm tra: {csvPreview.validCount}/{csvPreview.totalRows} dòng hợp lệ
                  </span>
                  {csvPreview.errorCount > 0 && (
                    <span className="text-red-600">
                      {csvPreview.errorCount} dòng lỗi
                    </span>
                  )}
                </div>
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {csvPreview.rows.map((r) => (
                    <div
                      key={r.rowNumber}
                      className="px-3.5 py-2 flex items-start justify-between gap-3"
                    >
                      <div>
                        <span className="font-mono font-semibold">
                          Dòng {r.rowNumber}:
                        </span>{' '}
                        {r.item?.name || '(Không rõ tên)'}
                        {r.error && (
                          <div className="text-red-600 font-semibold">{r.error}</div>
                        )}
                        {r.warning && (
                          <div className="text-[#D97706]">{r.warning}</div>
                        )}
                      </div>
                      <span
                        className={`font-semibold shrink-0 ${
                          r.valid ? 'text-[#16A34A]' : 'text-red-600'
                        }`}
                      >
                        {r.valid ? 'Hợp lệ' : 'Lỗi'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCsvDryRun()}
                disabled={csvBusy || !csvText.trim()}
                className="min-h-[40px] rounded-xl border border-[#2F6BFF] text-[#2F6BFF] px-4 text-xs font-semibold disabled:opacity-50"
              >
                {csvBusy ? 'Đang kiểm tra...' : 'Kiểm tra CSV (Dry-run)'}
              </button>
              <button
                type="button"
                onClick={() => void handleCsvCommit()}
                disabled={csvBusy || !csvPreview || csvPreview.validCount === 0}
                className="min-h-[40px] rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 text-xs font-semibold disabled:opacity-50"
              >
                Xác nhận nhập ({csvPreview?.validCount || 0} món)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
