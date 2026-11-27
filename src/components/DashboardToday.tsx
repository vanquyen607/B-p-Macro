import React, { useMemo, useState } from 'react';
import {
  Droplets,
  Flame,
  Plus,
  Minus,
  Scale,
  Trash2,
  Award,
  CheckCircle2,
  ArrowRight,
  Dumbbell,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  INTENSITY_LABELS,
  MEAL_TYPE_LABELS,
} from '../data/vietnameseFoods';
import { useFoodCatalog } from '../services/foodCatalog';
import {
  ActiveTab,
  DailyLog,
  DailyMealPlan,
  UserProfile,
} from '../types/nutrition';
import {
  calculateWorkoutAdjustedTargets,
  formatShortViDate,
  getPastDateKeys,
} from '../utils/nutrition';
import { FoodThumbnail } from './FoodThumbnail';
import { NumericTextInput } from './NumericTextInput';

interface DashboardTodayProps {
  profile: UserProfile;
  todayKey: string;
  todayLog: DailyLog;
  logsByDate: Record<string, DailyLog>;
  todayPlan: DailyMealPlan;
  streakCount: number;
  onAddWater: (deltaMl: number) => void;
  onSaveWeight: (weightKg: number) => void;
  onRemoveMeal: (mealId: string) => void;
  onUpdateMealServings: (mealId: string, servings: number) => void;
  onRemoveWorkout: (workoutId: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenWorkoutLogger: () => void;
}

export const DashboardToday: React.FC<DashboardTodayProps> = ({
  profile,
  todayKey,
  todayLog,
  logsByDate,
  todayPlan,
  streakCount,
  onAddWater,
  onSaveWeight,
  onRemoveMeal,
  onUpdateMealServings,
  onRemoveWorkout,
  onNavigateTab,
  onOpenWorkoutLogger,
}) => {
  const catalogFoods = useFoodCatalog();
  const [weightInput, setWeightInput] = useState<string>(
    String(todayLog.weightKg ?? profile.weightKg)
  );
  const [weightSavedToast, setWeightSavedToast] = useState(false);

  const adjusted = useMemo(
    () => calculateWorkoutAdjustedTargets(profile, todayLog.workouts || []),
    [profile, todayLog.workouts]
  );

  const totals = useMemo(() => {
    return todayLog.meals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [todayLog.meals]);

  const remainingCalories = adjusted.targetCalories - totals.calories;
  const calPercent = Math.min(
    100,
    Math.round((totals.calories / Math.max(1, adjusted.targetCalories)) * 100)
  );

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (calPercent / 100) * circumference;

  const waterPercent = Math.min(
    100,
    Math.round((todayLog.waterMl / Math.max(1, profile.waterTargetMl)) * 100)
  );

  const chartData7Days = useMemo(() => {
    const keys = getPastDateKeys(7);
    return keys.map((key) => {
      const log = logsByDate[key];
      const kcal = log
        ? log.meals.reduce((sum, m) => sum + m.calories, 0)
        : 0;
      return {
        day: formatShortViDate(key),
        calo: kcal,
        mucTieu: profile.targetCalories,
      };
    });
  }, [logsByDate, profile.targetCalories]);

  const unloggedPlanCount = todayPlan.slots.filter((s) => !s.consumed).length;
  const workouts = todayLog.workouts || [];

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (Number.isFinite(parsed) && parsed >= 25 && parsed <= 300) {
      onSaveWeight(Number(parsed.toFixed(1)));
      setWeightSavedToast(true);
      setTimeout(() => setWeightSavedToast(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Hôm nay · {formatShortViDate(todayKey)} · Mục tiêu{' '}
            {adjusted.targetCalories} kcal
            {adjusted.workoutCalories > 0 &&
              ` (gốc ${profile.targetCalories} + ${adjusted.workoutCalories} tập luyện)`}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white mt-0.5">
            Chào {profile.displayName}, giữ vững phong độ!
          </h1>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2">
          <Award className="w-5 h-5 text-[#FF4D3D]" />
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-none">
              Chuỗi liên tiếp
            </div>
            <div className="font-display text-xl font-bold tabular-nums text-[#14213D] dark:text-white leading-tight">
              {streakCount} ngày
            </div>
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
              <svg
                className="w-full h-full -rotate-90"
                viewBox="0 0 152 152"
                aria-label={`Đã nạp ${totals.calories} trên ${adjusted.targetCalories} kcal`}
              >
                <circle
                  cx="76"
                  cy="76"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="76"
                  cy="76"
                  r={radius}
                  fill="none"
                  stroke={remainingCalories < 0 ? '#FF4D3D' : '#14213D'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-[stroke-dashoffset] duration-700 ease-out dark:stroke-[#FF4D3D]"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {remainingCalories >= 0 ? 'Còn lại' : 'Vượt mức'}
                </span>
                <span className="font-display text-4xl font-extrabold tabular-nums text-[#14213D] dark:text-white leading-none mt-0.5">
                  {Math.abs(remainingCalories)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {totals.calories} / {adjusted.targetCalories} kcal
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-4">
              {[
                {
                  label: 'Đạm (Protein)',
                  current: totals.protein,
                  target: adjusted.targetProtein,
                  color: '#2F6BFF',
                },
                {
                  label: 'Tinh bột (Carbs)',
                  current: totals.carbs,
                  target: adjusted.targetCarbs,
                  color: '#FFA400',
                },
                {
                  label: 'Chất béo (Fat)',
                  current: totals.fat,
                  target: adjusted.targetFat,
                  color: '#19B37A',
                },
              ].map((m) => {
                const pct = Math.min(
                  100,
                  Math.round((m.current / Math.max(1, m.target)) * 100)
                );
                return (
                  <div key={m.label}>
                    <div className="flex items-baseline justify-between text-sm mb-1.5">
                      <span className="font-semibold text-[#14213D] dark:text-slate-100">
                        {m.label}
                      </span>
                      <span className="font-display text-lg font-bold tabular-nums text-[#14213D] dark:text-white">
                        {m.current}g{' '}
                        <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                          / {m.target}g ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('add')}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e84233] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Ghi món ăn
              </button>
              <button
                type="button"
                onClick={onOpenWorkoutLogger}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Dumbbell className="w-4 h-4 text-[#2F6BFF]" />
                Ghi buổi tập
              </button>
            </div>

            {unloggedPlanCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('menu')}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F6BFF] hover:underline"
              >
                Còn {unloggedPlanCount} bữa trong thực đơn
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Water & Weight */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplets className="w-5 h-5 text-[#2F6BFF]" />
                <h2 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
                  Nước uống hôm nay
                </h2>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[#2F6BFF]">
                {waterPercent}%
              </span>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white">
                {todayLog.waterMl} ml
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                / mục tiêu {profile.waterTargetMl} ml
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2F6BFF] transition-all duration-300"
                style={{ width: `${waterPercent}%` }}
              />
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAddWater(250)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2F6BFF]/10 text-[#2F6BFF] font-semibold text-xs hover:bg-[#2F6BFF]/20 transition-colors"
              >
                +250 ml (1 ly)
              </button>
              <button
                type="button"
                onClick={() => onAddWater(500)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#2F6BFF] text-white font-semibold text-xs hover:bg-[#2559db] transition-colors"
              >
                +500 ml (1 chai)
              </button>
              <button
                type="button"
                onClick={() => onAddWater(-250)}
                aria-label="Giảm 250 ml nước"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <form
            onSubmit={handleWeightSubmit}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#19B37A]" />
                <h2 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
                  Cân nặng hôm nay
                </h2>
              </div>
              {weightSavedToast && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#19B37A]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đã lưu
                </span>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="number"
                  step="0.1"
                  min={25}
                  max={300}
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  aria-label="Cân nặng hôm nay (kg)"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 pr-10 font-display text-2xl font-bold tabular-nums text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#19B37A]"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  kg
                </span>
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                Cập nhật
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Meals + Workouts + 7-Day Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Logged Meals */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Bữa đã ăn hôm nay ({todayLog.meals.length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('add')}
                className="text-xs font-semibold text-[#FF4D3D] hover:underline min-h-[36px] px-2"
              >
                + Thêm món
              </button>
            </div>

            {todayLog.meals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 py-8 px-4 text-center">
                <Flame className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  Bạn chưa ghi món ăn nào trong hôm nay.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('menu')}
                    className="min-h-[42px] rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 py-2 text-xs font-semibold"
                  >
                    Xem thực đơn gợi ý
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('add')}
                    className="min-h-[42px] rounded-xl bg-[#FF4D3D] text-white px-4 py-2 text-xs font-semibold"
                  >
                    Thêm món ngay
                  </button>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayLog.meals.map((meal) => {
                  const matchedFood = catalogFoods.find(
                    (f) => f.id === meal.foodId
                  );
                  const imgSrc = meal.imageUrl || matchedFood?.imageUrl || '';
                  return (
                    <li
                      key={meal.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center gap-3.5"
                    >
                      <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                        <FoodThumbnail src={imgSrc} alt={meal.name} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {MEAL_TYPE_LABELS[meal.mealType]} ·
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Giảm khẩu phần ${meal.name}`}
                              onClick={() =>
                                onUpdateMealServings(
                                  meal.id,
                                  meal.servings - 0.5
                                )
                              }
                              className="w-6 h-6 flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-[#FF4D3D] hover:border-[#FF4D3D]/50 transition-colors"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <NumericTextInput
                              value={meal.servings}
                              onCommit={(n) =>
                                onUpdateMealServings(meal.id, n)
                              }
                              min={0.1}
                              max={20}
                              step={0.5}
                              decimal
                              ariaLabel={`Khẩu phần ${meal.name} (phần)`}
                              className="w-12 h-6 rounded-md border border-slate-200 dark:border-slate-700 bg-transparent text-center text-xs tabular-nums text-slate-600 dark:text-slate-300 outline-none focus:border-[#FF4D3D]/60"
                            />
                            <button
                              type="button"
                              aria-label={`Tăng khẩu phần ${meal.name}`}
                              onClick={() =>
                                onUpdateMealServings(
                                  meal.id,
                                  meal.servings + 0.5
                                )
                              }
                              className="w-6 h-6 flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-[#FF4D3D] hover:border-[#FF4D3D]/50 transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <span>x phần</span>
                          </span>
                          {meal.isEstimate && <span>· Ước tính</span>}
                        </div>
                        <div className="text-sm font-semibold text-[#14213D] dark:text-white truncate">
                          {meal.name}
                        </div>
                        <div className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-[#FF4D3D]">
                            {meal.calories} kcal
                          </span>{' '}
                          ·{' '}
                          <span className="text-[#2F6BFF]">
                            {meal.protein}g Đạm
                          </span>{' '}
                          ·{' '}
                          <span className="text-[#FFA400]">
                            {meal.carbs}g Bột
                          </span>{' '}
                          ·{' '}
                          <span className="text-[#19B37A]">
                            {meal.fat}g Béo
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveMeal(meal.id)}
                        aria-label={`Xóa món ${meal.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Today's Workouts */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-5 h-5 text-[#2F6BFF]" />
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Tập luyện hôm nay ({workouts.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenWorkoutLogger}
                className="text-xs font-semibold text-[#2F6BFF] hover:underline min-h-[36px] px-2"
              >
                + Ghi buổi tập
              </button>
            </div>

            {workouts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chưa ghi buổi tập nào hôm nay. Khi ghi buổi tập, calo & tinh bột mục tiêu sẽ tự động điều chỉnh tăng để phục hồi cơ bắp.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {workouts.map((w) => (
                  <li
                    key={w.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#14213D] dark:text-white">
                        {w.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {w.durationMin} phút · Mức {INTENSITY_LABELS[w.intensity]} ·{' '}
                        <span className="font-semibold text-[#FF4D3D]">
                          -{w.caloriesBurned} kcal
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveWorkout(w.id)}
                      aria-label={`Xóa buổi tập ${w.name}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* 7-Day Calorie vs Target Chart */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Calo 7 ngày gần nhất
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                So với mục tiêu gốc {profile.targetCalories} kcal/ngày
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('progress')}
              className="text-xs font-semibold text-[#2F6BFF] hover:underline min-h-[36px]"
            >
              Chi tiết
            </button>
          </div>

          <div
            className="h-56 w-full mt-2"
            role="img"
            aria-label="Biểu đồ calo 7 ngày so với mục tiêu"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData7Days}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148,163,184,0.2)"
                />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${value ?? 0} kcal`, 'Đã nạp']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.2)',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={profile.targetCalories}
                  stroke="#FF4D3D"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Bar
                  dataKey="calo"
                  fill="#2F6BFF"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
};
