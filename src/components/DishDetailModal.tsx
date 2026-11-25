import React, { useState } from 'react';
import { AlertTriangle, X, Plus, Minus, Check, Flag, Loader2 } from 'lucide-react';
import { MealType, UserProfile, VietnameseFood } from '../types/nutrition';
import { MEAL_TYPE_LABELS } from '../data/vietnameseFoods';
import {
  clampServings,
  getFoodConflictReasons,
  scaleFoodMacros,
} from '../utils/nutrition';
import { submitFoodReport } from '../services/foodCatalog';
import { FoodThumbnail } from './FoodThumbnail';

interface DishDetailModalProps {
  food: VietnameseFood | null;
  profile?: UserProfile | null;
  initialServings?: number;
  initialMealType?: MealType;
  onClose: () => void;
  onLogMeal: (
    food: VietnameseFood,
    servings: number,
    mealType: MealType
  ) => void;
}

export const DishDetailModal: React.FC<DishDetailModalProps> = ({
  food,
  profile,
  initialServings = 1,
  initialMealType,
  onClose,
  onLogMeal,
}) => {
  const [servings, setServings] = useState(initialServings);
  const [mealType, setMealType] = useState<MealType>(
    initialMealType || food?.mealTypes[0] || 'lunch'
  );
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSuggestion, setReportSuggestion] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportSuccess, setReportSuccess] = useState('');

  if (!food) return null;

  const macros = scaleFoodMacros(food, servings);
  const conflicts = getFoodConflictReasons(food, profile);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError('');
    setReportSuccess('');
    if (reportReason.trim().length < 5) {
      setReportError('Vui lòng mô tả cụ thể điểm sai (ít nhất 5 ký tự).');
      return;
    }
    setReportLoading(true);
    try {
      const res = await submitFoodReport({
        food,
        reason: reportReason.trim(),
        suggestedCorrection: reportSuggestion.trim() || undefined,
      });
      setReportSuccess(res.message);
      setReportReason('');
      setReportSuggestion('');
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Không thể gửi báo cáo lúc này.'
      );
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-detail-title"
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="relative h-52 sm:h-60 shrink-0 bg-slate-200 dark:bg-slate-800">
          <FoodThumbnail src={food.imageUrl} alt={food.name} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết món ăn"
            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/65 backdrop-blur-sm transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <p className="text-xs text-slate-200">
              {food.servingLabel} · {Math.round(food.servingGrams * servings)}g
            </p>
            <h2
              id="dish-detail-title"
              className="font-display text-3xl font-bold leading-tight mt-0.5"
            >
              {food.name}
            </h2>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {conflicts.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF4D3D]" />
              <div>
                <div className="font-bold">Cảnh báo dị ứng / chế độ ăn</div>
                <div>Món này không phù hợp với khai báo của bạn: {conflicts.join(' · ')}</div>
              </div>
            </div>
          )}

          <p className="text-sm text-slate-600 dark:text-slate-300">
            {food.shortDesc}
          </p>

          {food.allergens.length > 0 && (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Thành phần có thể gây dị ứng: <strong>{food.allergens.join(', ')}</strong>
            </div>
          )}

          <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3 text-center">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Calo
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#FF4D3D]">
                {macros.calories}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Đạm
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#2F6BFF]">
                {macros.protein}g
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Tinh bột
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#FFA400]">
                {macros.carbs}g
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Chất béo
              </div>
              <div className="font-display text-2xl font-bold tabular-nums text-[#19B37A]">
                {macros.fat}g
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-3">
            <span>
              Nguồn: <strong>{food.source || 'VDD Quốc gia / Bếp Macro'}</strong>
              {food.verificationStatus === 'estimated'
                ? ' · Ước tính'
                : ' · Đã kiểm chứng'}
            </span>
            <button
              type="button"
              onClick={() => {
                setReportOpen((o) => !o);
                setReportError('');
                setReportSuccess('');
              }}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:text-[#FF4D3D] dark:hover:text-[#FF4D3D] transition-colors py-1"
            >
              <Flag className="w-3.5 h-3.5" />
              Báo số liệu sai
            </button>
          </div>

          {reportOpen && (
            <form
              onSubmit={handleSubmitReport}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2.5 text-xs"
            >
              <div className="font-bold text-[#14213D] dark:text-white">
                Báo cáo số liệu dinh dưỡng chưa chuẩn
              </div>
              <textarea
                rows={2}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Ví dụ: Khẩu phần 1 tô phở thực tế khoảng 480 kcal và 30g đạm..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
              <input
                type="text"
                value={reportSuggestion}
                onChange={(e) => setReportSuggestion(e.target.value)}
                placeholder="Đề xuất số liệu mới nếu có (không bắt buộc)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
              {reportError && (
                <div className="text-red-600 dark:text-red-400 font-medium">
                  {reportError}
                </div>
              )}
              {reportSuccess && (
                <div className="text-[#19B37A] font-medium">{reportSuccess}</div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={reportLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] font-semibold disabled:opacity-60"
                >
                  {reportLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Gửi báo cáo
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Khẩu phần (0.5x – 2.0x)
              </span>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-2 py-1">
                <button
                  type="button"
                  onClick={() => setServings((s) => clampServings(s - 0.25))}
                  aria-label="Giảm khẩu phần"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-display text-xl font-bold tabular-nums">
                  {servings}x
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => clampServings(s + 0.25))}
                  aria-label="Tăng khẩu phần"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Ghi vào bữa
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['breakfast', 'lunch', 'dinner', 'snack'] as MealType[]).map(
                  (mt) => (
                    <button
                      key={mt}
                      type="button"
                      onClick={() => setMealType(mt)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap px-2 ${
                        mealType === mt
                          ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {MEAL_TYPE_LABELS[mt]}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white mb-2">
              Nguyên liệu ({servings}x khẩu phần)
            </h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {food.ingredients.map((ing) => (
                <li
                  key={ing.name}
                  className="py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-700 dark:text-slate-200">
                    {ing.name}
                  </span>
                  <span className="font-medium tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {Math.round(ing.amount * servings * 10) / 10} {ing.unit}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white mb-2">
              Cách chế biến nhanh
            </h3>
            <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
              {food.recipeSteps.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              onLogMeal(food, servings, mealType);
              onClose();
            }}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-3 text-sm font-semibold text-white hover:bg-[#e84233] transition-colors"
          >
            <Check className="w-4 h-4" />
            Ghi vào nhật ký ({macros.calories} kcal)
          </button>
        </div>
      </div>
    </div>
  );
};
