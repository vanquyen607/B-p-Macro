import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Dumbbell,
  Loader2,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  INTENSITY_LABELS,
  MEAL_TYPE_LABELS,
  WORKOUT_EXERCISES,
} from '../data/vietnameseFoods';
import { getCatalogFoods, useFoodCatalog } from '../services/foodCatalog';
import {
  AIPhotoAnalysisResult,
  AIQuotaStatus,
  MealType,
  UserProfile,
  VietnameseFood,
  WorkoutExercise,
  WorkoutIntensity,
} from '../types/nutrition';
import {
  clampServings,
  estimateWorkoutCalories,
  getFoodConflictReasons,
  normalizeVietnamese,
  scaleFoodMacros,
} from '../utils/nutrition';
import { compressImageFile } from '../utils/imageUtils';
import {
  analyzeMealPhotoWithAI,
  fetchAIQuotaStatus,
  lookupNutritionWithAI,
} from '../services/dataSync';
import { syncPublicConfig, usePublicConfig } from '../services/publicConfig';
import { FoodThumbnail } from './FoodThumbnail';
import { NumericTextInput } from './NumericTextInput';
import { BarcodeScannerPanel } from './BarcodeScannerPanel';

export type AddFoodMode =
  | 'library'
  | 'ai-photo'
  | 'barcode'
  | 'ai-custom'
  | 'workout';

interface AddFoodViewProps {
  profile: UserProfile;
  initialMode?: AddFoodMode;
  onLogFood: (food: VietnameseFood, servings: number, mealType: MealType) => void;
  onLogCustomFood: (entry: {
    name: string;
    mealType: MealType;
    servings: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    isEstimate?: boolean;
  }) => void;
  onLogWorkout: (workout: {
    exercise: WorkoutExercise;
    intensity: WorkoutIntensity;
    durationMin: number;
    caloriesBurned: number;
  }) => void;
}

function getDefaultMealTypeByHour(): MealType {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 14) return 'lunch';
  if (h < 17) return 'snack';
  if (h < 21) return 'dinner';
  return 'snack';
}

export const AddFoodView: React.FC<AddFoodViewProps> = ({
  profile,
  initialMode = 'library',
  onLogFood,
  onLogCustomFood,
  onLogWorkout,
}) => {
  const [mode, setMode] = useState<AddFoodMode>(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const catalogFoods = useFoodCatalog();
  const [mealType, setMealType] = useState<MealType>(getDefaultMealTypeByHour);
  const [search, setSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedFood, setSelectedFood] = useState<VietnameseFood>(
    () => getCatalogFoods()[0]
  );

  useEffect(() => {
    setSelectedFood((prev) => {
      const updated = catalogFoods.find((f) => f.id === prev.id);
      return updated || catalogFoods[0] || prev;
    });
  }, [catalogFoods]);

  // Portion mode: by serving multiplier or exact grams
  const [portionMode, setPortionMode] = useState<'serving' | 'grams'>('serving');
  const [servings, setServings] = useState<number>(1);
  const [gramsInput, setGramsInput] = useState<number>(
    () => getCatalogFoods()[0]?.servingGrams || 300
  );
  // Raw text mirrors so the number fields can be cleared and retyped freely
  // (a number-state controlled input snaps back the moment it is emptied).
  const [gramsText, setGramsText] = useState<string>(String(gramsInput));
  const applyGrams = (g: number) => {
    setGramsInput(g);
    setGramsText(String(g));
  };

  // AI text lookup & Custom state
  const [aiQuota, setAiQuota] = useState<AIQuotaStatus | null>(null);
  const [aiQuery, setAiQuery] = useState('');
  const [aiGrams, setAiGrams] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNote, setAiNote] = useState('');
  const [isAiEstimate, setIsAiEstimate] = useState(false);

  // AI Photo recognition state (Feature 8)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoHint, setPhotoHint] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoResult, setPhotoResult] = useState<AIPhotoAnalysisResult | null>(
    null
  );
  const [photoEditName, setPhotoEditName] = useState('');
  const [photoEditCal, setPhotoEditCal] = useState(0);
  const [photoEditPro, setPhotoEditPro] = useState(0);
  const [photoEditCarb, setPhotoEditCarb] = useState(0);
  const [photoEditFat, setPhotoEditFat] = useState(0);

  const [customName, setCustomName] = useState('');
  const [customCal, setCustomCal] = useState<number>(350);
  const [customProtein, setCustomProtein] = useState<number>(25);
  const [customCarbs, setCustomCarbs] = useState<number>(40);
  const [customFat, setCustomFat] = useState<number>(10);

  const publicConfig = usePublicConfig();
  const isAiPaused = !publicConfig.aiEnabled;

  useEffect(() => {
    if (mode === 'ai-photo' || mode === 'ai-custom') {
      void syncPublicConfig();
      void fetchAIQuotaStatus().then((q) => {
        if (q) setAiQuota(q);
      });
    }
  }, [mode]);

  // Workout state
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    WORKOUT_EXERCISES[0].id
  );
  const [intensity, setIntensity] = useState<WorkoutIntensity>('moderate');
  const [durationMin, setDurationMin] = useState<number>(45);
  const [durationText, setDurationText] = useState<string>(String(45));
  const applyDuration = (m: number) => {
    setDurationMin(m);
    setDurationText(String(m));
  };

  const [savedNotice, setSavedNotice] = useState('');

  const filteredFoods = useMemo(() => {
    const q = normalizeVietnamese(search);
    if (!q) return catalogFoods;
    return catalogFoods.filter(
      (f) =>
        normalizeVietnamese(f.name).includes(q) ||
        normalizeVietnamese(f.shortDesc).includes(q)
    );
  }, [search, catalogFoods]);

  const effectiveServings = useMemo(() => {
    if (portionMode === 'serving') return servings;
    return Number(
      Math.max(
        0.1,
        Math.min(5, gramsInput / Math.max(1, selectedFood.servingGrams))
      ).toFixed(2)
    );
  }, [portionMode, servings, gramsInput, selectedFood.servingGrams]);

  const previewMacros = scaleFoodMacros(selectedFood, effectiveServings);
  const selectedConflicts = getFoodConflictReasons(selectedFood, profile);

  const selectedExercise =
    WORKOUT_EXERCISES.find((e) => e.id === selectedExerciseId) ||
    WORKOUT_EXERCISES[0];
  const estimatedBurn = estimateWorkoutCalories(
    selectedExercise,
    intensity,
    durationMin,
    profile.weightKg
  );

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleSelectFood = (food: VietnameseFood) => {
    setSelectedFood(food);
    applyGrams(food.servingGrams);
    setShowSuggestions(false);
  };

  const handleTriggerAiLookup = async (queryOverride?: string) => {
    if (isAiPaused) {
      setAiError(publicConfig.aiDisabledMessage);
      return;
    }
    const q = (queryOverride ?? aiQuery).trim();
    if (q.length < 2) {
      setAiError('Vui lòng nhập tên món ăn cần tra cứu (ít nhất 2 ký tự).');
      return;
    }
    setAiError('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAiError(
        'Bạn đang ngoại tuyến. Vui lòng kết nối mạng để dùng tra cứu AI hoặc chọn món từ thư viện miễn phí.'
      );
      return;
    }
    setAiLoading(true);
    try {
      const parsedGrams = aiGrams ? Number(aiGrams) : undefined;
      const { result, quota } = await lookupNutritionWithAI(q, parsedGrams);
      if (quota) setAiQuota(quota);
      setCustomName(`${result.name} (${result.servingLabel})`);
      setCustomCal(result.calories);
      setCustomProtein(result.protein);
      setCustomCarbs(result.carbs);
      setCustomFat(result.fat);
      setAiNote(result.note);
      setIsAiEstimate(true);
    } catch (err: unknown) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Không thể tra cứu AI lúc này. Bạn có thể tự nhập số liệu bên dưới.'
      );
      void fetchAIQuotaStatus().then((q2) => {
        if (q2) setAiQuota(q2);
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isAiPaused) {
      setPhotoError(publicConfig.aiDisabledMessage);
      return;
    }
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedMimes.has(file.type.toLowerCase())) {
      setPhotoError('Chỉ hỗ trợ ảnh đĩa ăn định dạng JPEG, PNG hoặc WebP.');
      return;
    }
    setPhotoError('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setPhotoError(
        'Bạn đang ngoại tuyến. Tính năng nhận diện ảnh AI cần kết nối mạng.'
      );
      return;
    }
    setPhotoResult(null);
    setPhotoLoading(true);
    try {
      const compressed = await compressImageFile(file, 1024, 0.82);
      setPhotoPreviewUrl(compressed.dataUrl);
      const { result, quota } = await analyzeMealPhotoWithAI(
        compressed.base64,
        compressed.mimeType,
        photoHint
      );
      if (quota) setAiQuota(quota);
      setPhotoResult(result);
      setPhotoEditName(`${result.dishName} (${result.servingDescription})`);
      setPhotoEditCal(result.totalCalories);
      setPhotoEditPro(result.totalProtein);
      setPhotoEditCarb(result.totalCarbs);
      setPhotoEditFat(result.totalFat);
    } catch (err: unknown) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : 'Không thể nhận diện ảnh món ăn lúc này. Bạn có thể thử lại hoặc nhập tay.'
      );
      void fetchAIQuotaStatus().then((q2) => {
        if (q2) setAiQuota(q2);
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleConfirmPhotoLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoEditName.trim()) return;
    onLogCustomFood({
      name: photoEditName.trim(),
      mealType,
      servings: 1,
      calories: Math.max(0, Math.round(photoEditCal)),
      protein: Math.max(0, Math.round(photoEditPro)),
      carbs: Math.max(0, Math.round(photoEditCarb)),
      fat: Math.max(0, Math.round(photoEditFat)),
      isEstimate: true,
    });
    showToast(`Đã lưu "${photoEditName.trim()}" vào nhật ký!`);
    setPhotoResult(null);
    setPhotoPreviewUrl('');
    setPhotoEditName('');
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onLogCustomFood({
      name: customName.trim(),
      mealType,
      servings: 1,
      calories: Math.max(0, Math.round(customCal)),
      protein: Math.max(0, Math.round(customProtein)),
      carbs: Math.max(0, Math.round(customCarbs)),
      fat: Math.max(0, Math.round(customFat)),
      isEstimate: isAiEstimate,
    });
    showToast(`Đã ghi "${customName.trim()}" vào nhật ký!`);
    setCustomName('');
    setAiNote('');
    setIsAiEstimate(false);
  };

  const handleWorkoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogWorkout({
      exercise: selectedExercise,
      intensity,
      durationMin,
      caloriesBurned: estimatedBurn,
    });
    showToast(
      `Đã ghi buổi tập ${selectedExercise.name} (-${estimatedBurn} kcal)`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
            Thêm món & Ghi buổi tập
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tìm món Việt, chụp ảnh đĩa ăn bằng AI, quét mã vạch bao bì hoặc ghi buổi tập MET
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto self-start max-w-full">
          {(
            [
              { id: 'library', label: 'Tìm món Việt' },
              { id: 'ai-photo', label: 'Chụp món AI' },
              { id: 'barcode', label: 'Quét mã vạch' },
              { id: 'ai-custom', label: 'Tra cứu / Nhập tay' },
              { id: 'workout', label: 'Ghi tập luyện' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                mode === t.id
                  ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {mode !== 'workout' && (
        <div className="flex flex-wrap items-center gap-2">
          {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map((mt) => (
            <button
              key={mt}
              type="button"
              onClick={() => setMealType(mt)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                mealType === mt
                  ? 'bg-[#FF4D3D] text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {MEAL_TYPE_LABELS[mt]}
            </button>
          ))}

          {savedNotice && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[#19B37A]">
              <Check className="w-4 h-4" />
              {savedNotice}
            </span>
          )}
        </div>
      )}

      {mode === 'workout' && savedNotice && (
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#19B37A]">
          <Check className="w-4 h-4" />
          {savedNotice}
        </div>
      )}

      {/* MODE 1: SEARCH LOCAL VIETNAMESE FOODS + AUTOCOMPLETE + GRAMS/SERVING */}
      {mode === 'library' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Gõ tên món để gợi ý (ví dụ: cơm tấm sườn, bún bò Huế)..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 pl-10 pr-4 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />

              {showSuggestions && search.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-12 z-20 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredFoods.slice(0, 5).map((food) => (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => handleSelectFood(food)}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                    >
                      <span className="text-sm font-semibold text-[#14213D] dark:text-white truncate">
                        {food.name}
                      </span>
                      <span className="text-xs text-[#FF4D3D] font-bold tabular-nums shrink-0">
                        {food.calories} kcal
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setShowSuggestions(false);
                      setAiQuery(search.trim());
                      setMode('ai-custom');
                      void handleTriggerAiLookup(search.trim());
                    }}
                    className="w-full px-3.5 py-3 text-left bg-[#2F6BFF]/8 hover:bg-[#2F6BFF]/15 flex items-center gap-2 text-xs font-semibold text-[#2F6BFF]"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    Không thấy món? Hỏi Gemini AI ước tính &ldquo;{search.trim()}&rdquo;
                  </button>
                </div>
              )}
            </div>

            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
              {filteredFoods.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-slate-500">
                    Chưa có &ldquo;{search}&rdquo; trong thư viện sẵn có.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAiQuery(search.trim());
                      setMode('ai-custom');
                      void handleTriggerAiLookup(search.trim());
                    }}
                    className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Sparkles className="w-4 h-4" />
                    Tra cứu bằng Gemini AI
                  </button>
                </div>
              ) : (
                filteredFoods.map((food) => {
                  const isSelected = selectedFood.id === food.id;
                  const conflicts = getFoodConflictReasons(food, profile);
                  return (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => handleSelectFood(food)}
                      className={`w-full py-2.5 px-2.5 rounded-xl flex items-center gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-[#2F6BFF]/10 dark:bg-[#2F6BFF]/20'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="w-14 h-11 rounded-lg overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                        <FoodThumbnail src={food.imageUrl} alt={food.name} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-[#14213D] dark:text-white truncate">
                          {food.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {food.calories} kcal · {food.protein}P · {food.carbs}C ·{' '}
                          {food.fat}F · {food.servingGrams}g
                        </div>
                        {conflicts.length > 0 && (
                          <div className="text-[11px] font-semibold text-[#FF4D3D] truncate">
                            Cảnh báo: {conflicts.join(', ')}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Portion & Grams Scaler */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center gap-3.5">
              <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                <FoodThumbnail
                  src={selectedFood.imageUrl}
                  alt={selectedFood.name}
                />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedFood.servingLabel} ({selectedFood.servingGrams}g chuẩn)
                </div>
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white leading-tight">
                  {selectedFood.name}
                </h2>
              </div>
            </div>

            {selectedConflicts.length > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF4D3D]" />
                <span>
                  Cảnh báo dị ứng / chế độ ăn: {selectedConflicts.join(' · ')}
                </span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Chọn đơn vị định lượng
                </span>
                <div className="inline-flex p-0.5 rounded-lg bg-[#F3F5F9] dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setPortionMode('serving')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                      portionMode === 'serving'
                        ? 'bg-white dark:bg-slate-900 text-[#14213D] dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    Bát / Đĩa
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortionMode('grams')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                      portionMode === 'grams'
                        ? 'bg-white dark:bg-slate-900 text-[#14213D] dark:text-white shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    Theo gam (g)
                  </button>
                </div>
              </div>

              {portionMode === 'serving' ? (
                <>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-slate-500">
                      {Math.round(selectedFood.servingGrams * servings)}g ước tính
                    </span>
                    <span className="font-display text-xl font-bold tabular-nums text-[#FF4D3D]">
                      {servings}x phần
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.25}
                    value={servings}
                    onChange={(e) =>
                      setServings(clampServings(Number(e.target.value)))
                    }
                    className="w-full accent-[#FF4D3D]"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    {[0.5, 0.75, 1.0, 1.5, 2.0].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setServings(v)}
                        className={`flex-1 min-h-[36px] rounded-lg text-xs font-semibold tabular-nums ${
                          servings === v
                            ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                            : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {v}x
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={20}
                      max={2000}
                      step={10}
                      value={gramsText}
                      onChange={(e) => {
                        setGramsText(e.target.value);
                        const n = Number(e.target.value);
                        if (e.target.value.trim() !== '' && Number.isFinite(n)) {
                          setGramsInput(n);
                        }
                      }}
                      onBlur={() => {
                        const n = Number(gramsText);
                        if (gramsText.trim() !== '' && Number.isFinite(n)) {
                          applyGrams(Math.max(10, Math.min(2000, n)));
                        } else {
                          setGramsText(String(gramsInput));
                        }
                      }}
                      aria-label="Khối lượng gam"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 pr-12 font-display text-2xl font-bold tabular-nums text-[#14213D] dark:text-white"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      gam
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {[150, 250, 350, 500].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => applyGrams(g)}
                        className="flex-1 min-h-[34px] rounded-lg bg-[#F3F5F9] dark:bg-slate-800 text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300"
                      >
                        {g}g
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3 text-center">
              <div>
                <div className="text-[11px] text-slate-500">Calo</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#FF4D3D]">
                  {previewMacros.calories}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Đạm</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#2F6BFF]">
                  {previewMacros.protein}g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Bột</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#FFA400]">
                  {previewMacros.carbs}g
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Béo</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#19B37A]">
                  {previewMacros.fat}g
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onLogFood(selectedFood, effectiveServings, mealType);
                showToast(
                  `Đã ghi ${selectedFood.name} (${effectiveServings}x)`
                );
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-3 text-sm font-bold text-white hover:bg-[#e84233] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Ghi vào {MEAL_TYPE_LABELS[mealType]}
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: MULTIMODAL GEMINI PHOTO RECOGNITION */}
      {mode === 'ai-photo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#FF4D3D]" />
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Nhận diện đĩa ăn bằng ảnh AI
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Chụp ảnh trực tiếp hoặc chọn ảnh bữa ăn. Ảnh bữa ăn sẽ được gửi qua máy chủ Bếp Macro tới Gemini AI để nhận diện thành phần và ước tính macro.
            </p>

            {isAiPaused && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200 leading-relaxed">
                <strong>AI đang tạm dừng:</strong> {publicConfig.aiDisabledMessage}
              </div>
            )}

            {aiQuota && (
              <div
                className={`rounded-xl border p-3 text-xs leading-relaxed ${
                  aiQuota.remaining === 0
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    : 'bg-[#F3F5F9] dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    Lượt AI hôm nay ({aiQuota.tier === 'account' ? 'Tài khoản' : 'Dùng thử'})
                  </span>
                  <span className="tabular-nums text-[#2F6BFF]">
                    Còn {aiQuota.remaining}/{aiQuota.limit} lượt
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  {aiQuota.remaining === 0
                    ? `Đã hết lượt hôm nay. Làm mới vào ${aiQuota.resetLabel}.`
                    : `Làm mới bộ đếm vào ${aiQuota.resetLabel}.`}
                </div>
              </div>
            )}

            <input
              type="text"
              value={photoHint}
              disabled={isAiPaused}
              onChange={(e) => setPhotoHint(e.target.value)}
              placeholder="Ghi chú thêm nếu muốn (vd: cơm ít, thêm trứng ốp la)..."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-xs text-[#14213D] dark:text-white disabled:opacity-60"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <label
                className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white ${
                  isAiPaused
                    ? 'bg-slate-400 cursor-not-allowed pointer-events-none'
                    : 'bg-[#FF4D3D] hover:bg-[#e84233] cursor-pointer'
                }`}
              >
                <Camera className="w-4 h-4" />
                Chụp ảnh món
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  disabled={isAiPaused}
                  onChange={(e) => void handlePhotoUpload(e)}
                  className="hidden"
                />
              </label>
              <label
                className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-[#14213D] dark:text-white ${
                  isAiPaused
                    ? 'opacity-50 cursor-not-allowed pointer-events-none'
                    : 'cursor-pointer hover:bg-slate-200/70 dark:hover:bg-slate-700'
                }`}
              >
                <Upload className="w-4 h-4" />
                Chọn từ thư viện
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isAiPaused}
                  onChange={(e) => void handlePhotoUpload(e)}
                  className="hidden"
                />
              </label>
            </div>

            {photoPreviewUrl && (
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <img
                  src={photoPreviewUrl}
                  alt="Ảnh đĩa ăn đang phân tích"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {photoLoading && (
              <div className="flex items-center gap-2 text-xs font-semibold text-[#2F6BFF]">
                <Loader2 className="w-4 h-4 animate-spin" />
                AI đang nhận diện món ăn và bóc tách thành phần...
              </div>
            )}

            {photoError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
                {photoError}
              </div>
            )}
          </div>

          <form
            onSubmit={handleConfirmPhotoLog}
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Kết quả phân tích & Chỉnh sửa
              </h2>
              {photoResult && (
                <span className="text-xs font-bold text-[#FFA400]">
                  Ước tính từ ảnh AI
                </span>
              )}
            </div>

            {!photoResult ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Hãy chụp hoặc tải lên ảnh đĩa thức ăn ở khung bên cạnh để AI tự động tính toán macro.
              </div>
            ) : (
              <>
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <strong>Lưu ý ước tính:</strong> {photoResult.confidenceNote} Bạn có thể sửa lại bất kỳ con số nào bên dưới trước khi lưu.
                </div>

                {photoResult.items.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="bg-[#F3F5F9] dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-[#14213D] dark:text-white">
                      Thành phần AI nhận diện trên đĩa ({photoResult.items.length})
                    </div>
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {photoResult.items.map((item, idx) => (
                        <li
                          key={idx}
                          className="px-3.5 py-2 flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-[#14213D] dark:text-slate-100">
                            {item.name} (~{item.estimatedGrams}g)
                          </span>
                          <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {item.calories} kcal · {item.protein}P · {item.carbs}C ·{' '}
                            {item.fat}F
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Tên món lưu vào nhật ký
                  </label>
                  <input
                    type="text"
                    required
                    value={photoEditName}
                    onChange={(e) => setPhotoEditName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#FF4D3D] mb-1">
                      Calo (kcal)
                    </label>
                    <NumericTextInput
                      min={0}
                      max={5000}
                      value={photoEditCal}
                      onCommit={setPhotoEditCal}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2F6BFF] mb-1">
                      Đạm (g)
                    </label>
                    <NumericTextInput
                      min={0}
                      max={400}
                      decimal
                      value={photoEditPro}
                      onCommit={setPhotoEditPro}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#FFA400] mb-1">
                      Tinh bột (g)
                    </label>
                    <NumericTextInput
                      min={0}
                      max={600}
                      decimal
                      value={photoEditCarb}
                      onCommit={setPhotoEditCarb}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#19B37A] mb-1">
                      Chất béo (g)
                    </label>
                    <NumericTextInput
                      min={0}
                      max={300}
                      decimal
                      value={photoEditFat}
                      onCommit={setPhotoEditFat}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-3 text-sm font-bold text-white hover:bg-[#e84233]"
                >
                  <Plus className="w-4 h-4" />
                  Xác nhận & Ghi vào {MEAL_TYPE_LABELS[mealType]}
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* MODE 3: BARCODE CAMERA SCANNER + OPEN FOOD FACTS */}
      {mode === 'barcode' && (
        <BarcodeScannerPanel
          mealType={mealType}
          onLogProduct={onLogCustomFood}
          onToast={showToast}
        />
      )}

      {/* MODE 4: GEMINI AI TEXT NUTRITION LOOKUP & EDITABLE MANUAL ENTRY */}
      {mode === 'ai-custom' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#2F6BFF]" />
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Tra cứu dinh dưỡng bằng AI
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Nhập món ăn bất kỳ không có trong thư viện (ví dụ: &ldquo;1 đĩa bánh cuốn chả lụa&rdquo;, &ldquo;bún đậu mắm tôm&rdquo;, &ldquo;cơm gà xối mỡ&rdquo;). Số liệu được gắn nhãn <strong>ước tính</strong> và cho phép bạn chỉnh lại.
            </p>

            {isAiPaused && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200 leading-relaxed">
                <strong>AI đang tạm dừng:</strong> {publicConfig.aiDisabledMessage}
              </div>
            )}

            {aiQuota && (
              <div
                className={`rounded-xl border p-3 text-xs leading-relaxed ${
                  aiQuota.remaining === 0
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    : 'bg-[#F3F5F9] dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    Lượt AI hôm nay ({aiQuota.tier === 'account' ? 'Tài khoản' : 'Dùng thử'})
                  </span>
                  <span className="tabular-nums text-[#2F6BFF]">
                    Còn {aiQuota.remaining}/{aiQuota.limit} lượt
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] opacity-85">
                  {aiQuota.remaining === 0
                    ? `Đã hết lượt hôm nay. Làm mới vào ${aiQuota.resetLabel}.`
                    : `Làm mới bộ đếm vào ${aiQuota.resetLabel}.`}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <input
                type="text"
                value={aiQuery}
                disabled={isAiPaused}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleTriggerAiLookup();
                  }
                }}
                placeholder="Tên món ăn cần tra cứu..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF] disabled:opacity-60"
              />

              <div className="flex gap-2">
                <input
                  type="number"
                  min={10}
                  max={2000}
                  disabled={isAiPaused}
                  value={aiGrams}
                  onChange={(e) => setAiGrams(e.target.value)}
                  placeholder="Khối lượng gam (tùy chọn)"
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-xs text-[#14213D] dark:text-white disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={aiLoading || isAiPaused}
                  onClick={() => void handleTriggerAiLookup()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F6BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2559db] disabled:opacity-50 whitespace-nowrap"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang tra...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Tra cứu AI
                    </>
                  )}
                </button>
              </div>
            </div>

            {aiError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
                {aiError}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMode('barcode')}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <QrCode className="w-4 h-4 text-[#2F6BFF]" />
              Hoặc quét mã vạch sản phẩm đóng gói
            </button>
          </div>

          <form
            onSubmit={handleCustomSubmit}
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Kiểm tra & Ghi vào nhật ký
              </h2>
              {isAiEstimate && (
                <span className="text-xs font-bold text-[#FFA400]">
                  Ước tính từ AI · Có thể sửa lại
                </span>
              )}
            </div>

            {aiNote && (
              <p className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3 text-xs text-slate-600 dark:text-slate-300">
                Ghi chú ước tính: {aiNote}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Tên món ăn / thực phẩm
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ví dụ: Cơm gà xối mỡ (1 đĩa 400g)"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#FF4D3D] mb-1">
                  Calo (kcal)
                </label>
                <NumericTextInput
                  min={0}
                  max={4000}
                  required
                  value={customCal}
                  onCommit={setCustomCal}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums text-[#14213D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2F6BFF] mb-1">
                  Đạm (g)
                </label>
                <NumericTextInput
                  min={0}
                  max={400}
                  required
                  decimal
                  value={customProtein}
                  onCommit={setCustomProtein}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums text-[#14213D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#FFA400] mb-1">
                  Tinh bột (g)
                </label>
                <NumericTextInput
                  min={0}
                  max={600}
                  required
                  decimal
                  value={customCarbs}
                  onCommit={setCustomCarbs}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums text-[#14213D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#19B37A] mb-1">
                  Chất béo (g)
                </label>
                <NumericTextInput
                  min={0}
                  max={300}
                  required
                  decimal
                  value={customFat}
                  onCommit={setCustomFat}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 font-display text-xl font-bold tabular-nums text-[#14213D] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-3 text-sm font-bold text-white hover:bg-[#e84233] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Lưu vào {MEAL_TYPE_LABELS[mealType]}
            </button>
          </form>
        </div>
      )}

      {/* MODE 5: WORKOUT LOGGING (MET) */}
      {mode === 'workout' && (
        <form
          onSubmit={handleWorkoutSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
        >
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-5 h-5 text-[#2F6BFF]" />
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Chọn bộ môn & thời lượng tập
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {WORKOUT_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedExerciseId(ex.id)}
                  className={`min-h-[58px] text-left rounded-xl border p-3 transition-colors ${
                    selectedExerciseId === ex.id
                      ? 'border-[#2F6BFF] bg-[#2F6BFF]/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="text-xs font-bold text-[#14213D] dark:text-white">
                    {ex.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {ex.category} · MET {ex.metByIntensity[intensity]}
                  </div>
                </button>
              ))}
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Mức độ gắng sức
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'moderate', 'vigorous'] as WorkoutIntensity[]).map(
                  (lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setIntensity(lvl)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                        intensity === lvl
                          ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                          : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {INTENSITY_LABELS[lvl]} (MET{' '}
                      {selectedExercise.metByIntensity[lvl]})
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Thời lượng tập (phút)
                </label>
                <span className="font-display text-xl font-bold tabular-nums text-[#2F6BFF]">
                  {durationMin} phút
                </span>
              </div>
              <div className="flex items-center gap-2 mb-2">
                {[20, 30, 45, 60, 90].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => applyDuration(m)}
                    className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold tabular-nums ${
                      durationMin === m
                        ? 'bg-[#2F6BFF] text-white'
                        : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m}p
                  </button>
                ))}
              </div>
              <input
                type="number"
                inputMode="numeric"
                min={5}
                max={360}
                value={durationText}
                onChange={(e) => {
                  setDurationText(e.target.value);
                  const n = Number(e.target.value);
                  if (e.target.value.trim() !== '' && Number.isFinite(n)) {
                    setDurationMin(n);
                  }
                }}
                onBlur={() => {
                  const n = Number(durationText);
                  if (durationText.trim() !== '' && Number.isFinite(n)) {
                    applyDuration(Math.max(5, Math.min(360, n)));
                  } else {
                    setDurationText(String(durationMin));
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 font-display text-xl font-bold tabular-nums text-[#14213D] dark:text-white"
              />
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Ước tính tiêu hao theo cân nặng {profile.weightKg} kg
            </div>
            <div className="font-display text-5xl font-extrabold tabular-nums text-[#FF4D3D] leading-none">
              -{estimatedBurn} kcal
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Công thức: MET ({selectedExercise.metByIntensity[intensity]}) ×{' '}
              {profile.weightKg} kg × {(durationMin / 60).toFixed(2)} giờ. Khi ghi buổi tập, mục tiêu Calo và Tinh bột (Carb) hôm nay sẽ tự động cộng thêm phần năng lượng phục hồi.
            </p>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-3 text-sm font-bold text-white hover:bg-[#e84233] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Ghi buổi tập vào hôm nay
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
