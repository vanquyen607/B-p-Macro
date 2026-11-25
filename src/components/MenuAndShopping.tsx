import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileDown,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  Shuffle,
  SlidersHorizontal,
  Unlock,
  Utensils,
} from 'lucide-react';
import {
  MEAL_TYPE_LABELS,
  VIETNAMESE_WEEKDAY_FULL,
  VIETNAMESE_WEEKDAY_SHORT,
} from '../data/vietnameseFoods';
import { useFoodCatalog } from '../services/foodCatalog';
import {
  AllergenType,
  DailyMealPlan,
  DietPreference,
  MealPlanSlot,
  MealType,
  UserProfile,
  VietnameseFood,
  WeeklyMealPlan,
} from '../types/nutrition';
import {
  aggregateShoppingList,
  aggregateWeeklyShoppingList,
  clampServings,
  formatShortViDate,
  getFoodConflictReasons,
  normalizeVietnamese,
  scaleFoodMacros,
} from '../utils/nutrition';
import { DietAllergyPanel } from './DietAllergyPanel';
import { FoodThumbnail } from './FoodThumbnail';
import { WeeklyPrintPreviewModal } from './WeeklyPrintPreviewModal';

interface MenuAndShoppingProps {
  profile: UserProfile;
  todayPlan: DailyMealPlan;
  weeklyPlan: WeeklyMealPlan;
  onUpdateDietSettings: (next: {
    dietPreferences: DietPreference[];
    allergies: AllergenType[];
    dislikedFoods: string[];
  }) => void;
  onRegeneratePlan: () => void;
  onSwapSlotFood: (slotType: MealType) => void;
  onChangeSlotServings: (slotType: MealType, servings: number) => void;
  onToggleLockSlot: (slotType: MealType) => void;
  onConsumeSlot: (slot: MealPlanSlot, food: VietnameseFood) => void;
  onToggleShoppingItem: (key: string) => void;
  onClearShoppingChecked: () => void;
  onRegenerateWeeklyPlan: () => void;
  onSwapWeeklySlotFood: (dateKey: string, slotType: MealType) => void;
  onToggleWeeklyLockSlot: (dateKey: string, slotType: MealType) => void;
  onSwapTwoWeeklySlots: (
    from: { dateKey: string; slotType: MealType },
    to: { dateKey: string; slotType: MealType }
  ) => void;
  onDuplicateDayInWeek: (sourceDateKey: string, targetDateKey: string | 'all') => void;
  onToggleWeeklyShoppingItem: (key: string) => void;
  onClearWeeklyShoppingChecked: () => void;
  onSelectDishDetail: (
    food: VietnameseFood,
    servings?: number,
    mealType?: MealType
  ) => void;
  onQuickLogFood: (
    food: VietnameseFood,
    servings: number,
    mealType: MealType
  ) => void;
}

export const MenuAndShopping: React.FC<MenuAndShoppingProps> = ({
  profile,
  todayPlan,
  weeklyPlan,
  onUpdateDietSettings,
  onRegeneratePlan,
  onSwapSlotFood,
  onChangeSlotServings,
  onToggleLockSlot,
  onConsumeSlot,
  onToggleShoppingItem,
  onClearShoppingChecked,
  onRegenerateWeeklyPlan,
  onSwapWeeklySlotFood,
  onToggleWeeklyLockSlot,
  onSwapTwoWeeklySlots,
  onDuplicateDayInWeek,
  onToggleWeeklyShoppingItem,
  onClearWeeklyShoppingChecked,
  onSelectDishDetail,
  onQuickLogFood,
}) => {
  const catalogFoods = useFoodCatalog();
  const [subTab, setSubTab] = useState<'plan' | 'weekly' | 'library' | 'shopping'>('plan');
  const [shoppingScope, setShoppingScope] = useState<'today' | 'week'>('today');
  const [showDietDrawer, setShowDietDrawer] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);

  // Drag & drop + mobile tap-swap state for weekly planner
  const [draggedSlot, setDraggedSlot] = useState<{
    dateKey: string;
    slotType: MealType;
  } | null>(null);
  const [selectedSwapSource, setSelectedSwapSource] = useState<{
    dateKey: string;
    slotType: MealType;
  } | null>(null);
  const [duplicateSourceDate, setDuplicateSourceDate] = useState<string>(
    weeklyPlan.days[0]?.dateKey || ''
  );
  const [duplicateTargetDate, setDuplicateTargetDate] = useState<string>('all');

  // Library filters
  const [searchQuery, setSearchQuery] = useState('');
  const [mealFilter, setMealFilter] = useState<'all' | MealType>('all');
  const [tagFilter, setTagFilter] = useState<
    'all' | 'high-protein' | 'low-fat' | 'quick'
  >('all');
  const [respectDietFilter, setRespectDietFilter] = useState(true);

  const hasDietRules =
    (profile.dietPreferences?.length || 0) > 0 ||
    (profile.allergies?.length || 0) > 0 ||
    (profile.dislikedFoods?.length || 0) > 0;

  const planSummary = useMemo(() => {
    return todayPlan.slots.reduce(
      (acc, slot) => {
        const food = catalogFoods.find((f) => f.id === slot.foodId);
        if (!food) return acc;
        const m = scaleFoodMacros(food, slot.servings);
        return {
          calories: acc.calories + m.calories,
          protein: acc.protein + m.protein,
          carbs: acc.carbs + m.carbs,
          fat: acc.fat + m.fat,
        };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [todayPlan.slots, catalogFoods]);

  const todayShoppingItems = useMemo(
    () => aggregateShoppingList(todayPlan.slots, todayPlan.shoppingChecked),
    [todayPlan.slots, todayPlan.shoppingChecked]
  );

  const weeklyShoppingItems = useMemo(
    () =>
      aggregateWeeklyShoppingList(weeklyPlan.days, weeklyPlan.shoppingChecked),
    [weeklyPlan.days, weeklyPlan.shoppingChecked]
  );

  const activeShoppingItems =
    shoppingScope === 'today' ? todayShoppingItems : weeklyShoppingItems;

  const groupedShopping = useMemo(() => {
    const groups: Record<string, typeof activeShoppingItems> = {};
    for (const item of activeShoppingItems) {
      if (!groups[item.category]) groups[item.category] = [];
      groups[item.category].push(item);
    }
    return groups;
  }, [activeShoppingItems]);

  const filteredFoods = useMemo(() => {
    const normQ = normalizeVietnamese(searchQuery);
    return catalogFoods.filter((food) => {
      if (mealFilter !== 'all' && !food.mealTypes.includes(mealFilter)) {
        return false;
      }
      if (tagFilter !== 'all' && !food.tags.includes(tagFilter)) {
        return false;
      }
      if (respectDietFilter && hasDietRules) {
        if (getFoodConflictReasons(food, profile).length > 0) {
          return false;
        }
      }
      if (normQ) {
        const matchName = normalizeVietnamese(food.name).includes(normQ);
        const matchDesc = normalizeVietnamese(food.shortDesc).includes(normQ);
        return matchName || matchDesc;
      }
      return true;
    });
  }, [
    catalogFoods,
    searchQuery,
    mealFilter,
    tagFilter,
    respectDietFilter,
    hasDietRules,
    profile,
  ]);

  const checkedCount = activeShoppingItems.filter((i) => i.checked).length;

  return (
    <>
      <div className={pdfPreviewOpen ? 'no-print space-y-6' : 'space-y-6'}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
            Thực đơn & Thư viện món Việt
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Khẩu phần co giãn 0.5x – 2.0x · Tự động lọc theo chế độ ăn & dị ứng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDietDrawer((s) => !s)}
            className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              hasDietRules
                ? 'border-[#19B37A] bg-[#19B37A]/10 text-[#19B37A]'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            Chế độ ăn & Dị ứng
            {hasDietRules &&
              ` (${
                (profile.dietPreferences?.length || 0) +
                (profile.allergies?.length || 0) +
                (profile.dislikedFoods?.length || 0)
              })`}
          </button>

          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'plan', label: 'Hôm nay' },
                { id: 'weekly', label: 'Cả tuần (7 ngày)' },
                { id: 'library', label: 'Thư viện món' },
                { id: 'shopping', label: `Đi chợ` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  subTab === t.id
                    ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#14213D] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Diet & Allergy Filter Drawer */}
      {showDietDrawer && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
              Bộ lọc chế độ ăn & Khai báo dị ứng
            </h2>
            <button
              type="button"
              onClick={() => setShowDietDrawer(false)}
              className="text-xs font-semibold text-[#2F6BFF] hover:underline"
            >
              Thu gọn
            </button>
          </div>
          <DietAllergyPanel
            dietPreferences={profile.dietPreferences || []}
            allergies={profile.allergies || []}
            dislikedFoods={profile.dislikedFoods || []}
            compact
            onChange={onUpdateDietSettings}
          />
        </div>
      )}

      {/* SUBTAB 1: 4-MEAL DAILY PLAN */}
      {subTab === 'plan' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 sm:gap-8">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Tổng thực đơn hôm nay
                </div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-[#FF4D3D]">
                  {planSummary.calories} / {profile.targetCalories} kcal
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm tabular-nums">
                <div>
                  <span className="text-xs text-slate-500 block">Đạm</span>
                  <span className="font-display text-lg font-bold text-[#2F6BFF]">
                    {planSummary.protein}g
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Tinh bột</span>
                  <span className="font-display text-lg font-bold text-[#FFA400]">
                    {planSummary.carbs}g
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Chất béo</span>
                  <span className="font-display text-lg font-bold text-[#19B37A]">
                    {planSummary.fat}g
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onRegeneratePlan}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 py-2 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              Đổi thực đơn mới
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {todayPlan.slots.map((slot) => {
              const food =
                catalogFoods.find((f) => f.id === slot.foodId) ||
                catalogFoods[0];
              const m = scaleFoodMacros(food, slot.servings);
              const conflicts = getFoodConflictReasons(food, profile);

              return (
                <article
                  key={slot.slotType}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
                >
                  <div className="flex gap-4 p-4">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectDishDetail(food, slot.servings, slot.slotType)
                      }
                      className="w-28 h-24 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800"
                    >
                      <FoodThumbnail src={food.imageUrl} alt={food.name} />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#FF4D3D]">
                          {MEAL_TYPE_LABELS[slot.slotType]} · {slot.servings}x phần
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleLockSlot(slot.slotType)}
                          aria-label={
                            slot.locked
                              ? 'Mở khóa món này'
                              : 'Khóa món này khi tạo lại thực đơn'
                          }
                          className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                            slot.locked
                              ? 'bg-[#2F6BFF]/12 text-[#2F6BFF]'
                              : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {slot.locked ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <Unlock className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onSelectDishDetail(food, slot.servings, slot.slotType)
                        }
                        className="text-left font-bold text-base text-[#14213D] dark:text-white hover:underline line-clamp-2 mt-0.5"
                      >
                        {food.name}
                      </button>

                      {conflicts.length > 0 && (
                        <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#FF4D3D]" />
                          <span className="truncate">{conflicts.join(' · ')}</span>
                        </div>
                      )}

                      <div className="mt-1.5 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        <strong className="text-[#14213D] dark:text-white">
                          {m.calories} kcal
                        </strong>{' '}
                        · <span className="text-[#2F6BFF]">{m.protein}g Đạm</span> ·{' '}
                        <span className="text-[#FFA400]">{m.carbs}g Bột</span> ·{' '}
                        <span className="text-[#19B37A]">{m.fat}g Béo</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/40">
                    <div className="flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeSlotServings(
                            slot.slotType,
                            clampServings(slot.servings - 0.25)
                          )
                        }
                        aria-label="Giảm khẩu phần"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 dark:text-slate-300"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-bold tabular-nums px-1">
                        {slot.servings}x
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeSlotServings(
                            slot.slotType,
                            clampServings(slot.servings + 0.25)
                          )
                        }
                        aria-label="Tăng khẩu phần"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 dark:text-slate-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSwapSlotFood(slot.slotType)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        Đổi món
                      </button>

                      <button
                        type="button"
                        onClick={() => onConsumeSlot(slot, food)}
                        className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          slot.consumed
                            ? 'bg-[#19B37A]/15 text-[#19B37A]'
                            : 'bg-[#FF4D3D] text-white hover:bg-[#e84233]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {slot.consumed ? 'Đã ghi' : 'Đã ăn'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 2: 7-DAY WEEKLY PLANNER & PDF EXPORT */}
      {subTab === 'weekly' && (
        <div className="space-y-5">
          {/* Weekly Action Bar */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Thực đơn tuần (T2 – CN)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kéo thả món giữa các bữa (hoặc chạm nút Hoán đổi) · Bấm khóa để giữ món yêu thích khi tạo lại
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onRegenerateWeeklyPlan}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                Tạo lại tuần mới
              </button>

              <button
                type="button"
                onClick={() => setPdfPreviewOpen(true)}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e84233] transition-colors whitespace-nowrap"
              >
                <FileDown className="w-4 h-4" />
                Tải PDF
              </button>
            </div>
          </div>

          {/* Duplicate Day Control */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
            <Copy className="w-4 h-4 text-[#2F6BFF] shrink-0" />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Nhân bản ngày:
            </span>
            <select
              value={duplicateSourceDate}
              onChange={(e) => setDuplicateSourceDate(e.target.value)}
              aria-label="Chọn ngày nguồn để nhân bản"
              className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold text-[#14213D] dark:text-white"
            >
              {weeklyPlan.days.map((d, idx) => (
                <option key={d.dateKey} value={d.dateKey}>
                  {VIETNAMESE_WEEKDAY_FULL[idx]} ({formatShortViDate(d.dateKey)})
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-400">→</span>
            <select
              value={duplicateTargetDate}
              onChange={(e) => setDuplicateTargetDate(e.target.value)}
              aria-label="Chọn ngày đích để nhân bản"
              className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold text-[#14213D] dark:text-white"
            >
              <option value="all">Tất cả 6 ngày còn lại (Meal Prep)</option>
              {weeklyPlan.days.map((d, idx) => (
                <option key={d.dateKey} value={d.dateKey}>
                  {VIETNAMESE_WEEKDAY_FULL[idx]} ({formatShortViDate(d.dateKey)})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                onDuplicateDayInWeek(
                  duplicateSourceDate,
                  duplicateTargetDate as string | 'all'
                )
              }
              className="min-h-[38px] rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-3.5 text-xs font-semibold hover:opacity-90"
            >
              Áp dụng
            </button>

            {selectedSwapSource && (
              <div className="ml-auto flex items-center gap-2 text-xs text-[#2F6BFF] font-semibold">
                <span>Đang chọn 1 bữa để hoán đổi — hãy chạm vào bữa đích</span>
                <button
                  type="button"
                  onClick={() => setSelectedSwapSource(null)}
                  className="underline text-slate-500"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>

          {/* 7-Day Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {weeklyPlan.days.map((day, idx) => {
              let dayCal = 0;
              let dayPro = 0;
              for (const s of day.slots) {
                const f = catalogFoods.find((x) => x.id === s.foodId);
                if (f) {
                  const m = scaleFoodMacros(f, s.servings);
                  dayCal += m.calories;
                  dayPro += m.protein;
                }
              }

              return (
                <section
                  key={day.dateKey}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
                >
                  <div className="px-4 py-3 bg-[#14213D] text-white flex items-center justify-between">
                    <div>
                      <span className="font-display text-xl font-bold">
                        {VIETNAMESE_WEEKDAY_SHORT[idx]} ·{' '}
                        {VIETNAMESE_WEEKDAY_FULL[idx]}
                      </span>
                      <span className="ml-2 text-xs text-slate-300 tabular-nums">
                        {formatShortViDate(day.dateKey)}
                      </span>
                    </div>
                    <div className="text-xs font-bold tabular-nums text-[#FFA400]">
                      {dayCal} kcal · {dayPro}g P
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800 p-2">
                    {day.slots.map((slot) => {
                      const food =
                        catalogFoods.find((f) => f.id === slot.foodId) ||
                        catalogFoods[0];
                      const m = scaleFoodMacros(food, slot.servings);
                      const isSwapSelected =
                        selectedSwapSource?.dateKey === day.dateKey &&
                        selectedSwapSource?.slotType === slot.slotType;

                      return (
                        <div
                          key={slot.slotType}
                          draggable
                          onDragStart={() =>
                            setDraggedSlot({
                              dateKey: day.dateKey,
                              slotType: slot.slotType,
                            })
                          }
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (draggedSlot) {
                              onSwapTwoWeeklySlots(draggedSlot, {
                                dateKey: day.dateKey,
                                slotType: slot.slotType,
                              });
                              setDraggedSlot(null);
                            }
                          }}
                          className={`p-2.5 rounded-xl transition-colors cursor-grab active:cursor-grabbing ${
                            isSwapSelected
                              ? 'bg-[#2F6BFF]/12 ring-2 ring-[#2F6BFF]'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-semibold text-[#FF4D3D]">
                                {MEAL_TYPE_LABELS[slot.slotType]} · {slot.servings}x ·{' '}
                                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                                  {m.calories} kcal
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectDishDetail(
                                    food,
                                    slot.servings,
                                    slot.slotType
                                  )
                                }
                                className="text-left text-xs font-bold text-[#14213D] dark:text-white hover:underline line-clamp-1 mt-0.5"
                              >
                                {food.name}
                              </button>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleWeeklyLockSlot(
                                    day.dateKey,
                                    slot.slotType
                                  )
                                }
                                aria-label="Khóa món trong tuần"
                                className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg ${
                                  slot.locked
                                    ? 'bg-[#2F6BFF]/12 text-[#2F6BFF]'
                                    : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {slot.locked ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : (
                                  <Unlock className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (selectedSwapSource) {
                                    onSwapTwoWeeklySlots(selectedSwapSource, {
                                      dateKey: day.dateKey,
                                      slotType: slot.slotType,
                                    });
                                    setSelectedSwapSource(null);
                                  } else {
                                    onSwapWeeklySlotFood(
                                      day.dateKey,
                                      slot.slotType
                                    );
                                  }
                                }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  setSelectedSwapSource({
                                    dateKey: day.dateKey,
                                    slotType: slot.slotType,
                                  });
                                }}
                                title={
                                  selectedSwapSource
                                    ? 'Thả vào vị trí này'
                                    : 'Đổi món khác (hoặc kéo thả để hoán đổi)'
                                }
                                aria-label="Đổi món"
                                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Shuffle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 3: VIETNAMESE FOOD LIBRARY */}
      {subTab === 'library' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm món Việt (ví dụ: phở gà, cơm tấm, đậu hũ...)"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 pl-10 pr-4 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'Tất cả bữa' },
                  { id: 'breakfast', label: 'Bữa sáng' },
                  { id: 'lunch', label: 'Bữa trưa' },
                  { id: 'dinner', label: 'Bữa tối' },
                  { id: 'snack', label: 'Bữa phụ' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMealFilter(f.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    mealFilter === f.id
                      ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                      : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}

              <span className="text-slate-300 dark:text-slate-700 px-1">|</span>

              {(
                [
                  { id: 'all', label: 'Mọi nhóm' },
                  { id: 'high-protein', label: 'Giàu đạm' },
                  { id: 'low-fat', label: 'Ít béo' },
                  { id: 'quick', label: 'Nhanh gọn' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTagFilter(t.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    tagFilter === t.id
                      ? 'bg-[#2F6BFF] text-white'
                      : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}

              {hasDietRules && (
                <label className="ml-auto inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={respectDietFilter}
                    onChange={(e) => setRespectDietFilter(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#19B37A]"
                  />
                  Ẩn món xung đột dị ứng / chế độ ăn
                </label>
              )}
            </div>
          </div>

          {filteredFoods.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center">
              <Utensils className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Không tìm thấy món phù hợp với bộ lọc hiện tại.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFoods.map((food) => {
                const conflicts = getFoodConflictReasons(food, profile);
                return (
                  <article
                    key={food.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDishDetail(food, 1)}
                      className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
                    >
                      <FoodThumbnail src={food.imageUrl} alt={food.name} />
                    </button>

                    <div className="p-4 flex-1 flex flex-col">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {food.servingLabel} · {food.servingGrams}g
                      </div>
                      <h3 className="mt-1 font-bold text-base text-[#14213D] dark:text-white">
                        {food.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {food.shortDesc}
                      </p>

                      {conflicts.length > 0 && (
                        <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FF4D3D]" />
                          <span>{conflicts.join(' · ')}</span>
                        </div>
                      )}

                      <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs tabular-nums">
                        <span className="font-display text-xl font-bold text-[#FF4D3D]">
                          {food.calories} kcal
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          <strong className="text-[#2F6BFF]">
                            {food.protein}P
                          </strong>{' '}
                          ·{' '}
                          <strong className="text-[#FFA400]">
                            {food.carbs}C
                          </strong>{' '}
                          ·{' '}
                          <strong className="text-[#19B37A]">{food.fat}F</strong>
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDishDetail(food, 1)}
                          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Công thức
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onQuickLogFood(
                              food,
                              1,
                              food.mealTypes[0] || 'lunch'
                            )
                          }
                          className="min-h-[40px] rounded-xl bg-[#FF4D3D] text-xs font-semibold text-white hover:bg-[#e84233]"
                        >
                          + Ghi 1 phần
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: SHOPPING LIST (TODAY OR WEEKLY AGGREGATED) */}
      {subTab === 'shopping' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <ShoppingBasket className="w-6 h-6 text-[#19B37A]" />
              <div>
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Danh sách đi chợ{' '}
                  {shoppingScope === 'today' ? 'hôm nay' : 'cả tuần (7 ngày)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Đã mua {checkedCount} / {activeShoppingItems.length} nguyên liệu (cộng dồn tự động)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-[#F3F5F9] dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setShoppingScope('today')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                    shoppingScope === 'today'
                      ? 'bg-white dark:bg-slate-900 text-[#14213D] dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  onClick={() => setShoppingScope('week')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                    shoppingScope === 'week'
                      ? 'bg-white dark:bg-slate-900 text-[#14213D] dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Gộp cả tuần
                </button>
              </div>

              {shoppingScope === 'week' && (
                <button
                  type="button"
                  onClick={() => setPdfPreviewOpen(true)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D3D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#e84233]"
                >
                  <FileDown className="w-4 h-4" />
                  Tải PDF
                </button>
              )}

              {checkedCount > 0 && (
                <button
                  type="button"
                  onClick={
                    shoppingScope === 'today'
                      ? onClearShoppingChecked
                      : onClearWeeklyShoppingChecked
                  }
                  className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Bỏ tick
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Object.entries(groupedShopping).map(([category, items]) => (
              <div key={category}>
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                  {category}
                </h3>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() =>
                          shoppingScope === 'today'
                            ? onToggleShoppingItem(item.key)
                            : onToggleWeeklyShoppingItem(item.key)
                        }
                        className="w-full min-h-[46px] py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-2 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                              item.checked
                                ? 'bg-[#19B37A] border-[#19B37A] text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {item.checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span
                            className={`text-sm truncate ${
                              item.checked
                                ? 'line-through text-slate-400'
                                : 'text-[#14213D] dark:text-slate-100 font-medium'
                            }`}
                          >
                            {item.name}
                          </span>
                        </div>
                        <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {item.amount} {item.unit}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      </div>

      <WeeklyPrintPreviewModal
        open={pdfPreviewOpen}
        onClose={() => setPdfPreviewOpen(false)}
        profile={profile}
        weeklyPlan={weeklyPlan}
        weeklyShoppingItems={weeklyShoppingItems}
      />
    </>
  );
};
