import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import {
  MEAL_TYPE_LABELS,
  VIETNAMESE_WEEKDAY_FULL,
} from '../data/vietnameseFoods';
import { useFoodCatalog } from '../services/foodCatalog';
import {
  ShoppingListItem,
  UserProfile,
  WeeklyMealPlan,
} from '../types/nutrition';
import { formatShortViDate, scaleFoodMacros } from '../utils/nutrition';

interface WeeklyPrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  weeklyPlan: WeeklyMealPlan;
  weeklyShoppingItems: ShoppingListItem[];
}

export const WeeklyPrintPreviewModal: React.FC<WeeklyPrintPreviewModalProps> = ({
  open,
  onClose,
  profile,
  weeklyPlan,
  weeklyShoppingItems,
}) => {
  const catalogFoods = useFoodCatalog();
  if (!open) return null;

  const groupedShopping: Record<string, ShoppingListItem[]> = {};
  for (const item of weeklyShoppingItems) {
    if (!groupedShopping[item.category]) groupedShopping[item.category] = [];
    groupedShopping[item.category].push(item);
  }

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPrintableHtml = () => {
    const daysHtml = weeklyPlan.days
      .map((day, idx) => {
        const dayTitle = VIETNAMESE_WEEKDAY_FULL[idx] || `Ngày ${idx + 1}`;
        let dayCal = 0;
        let dayPro = 0;
        const rows = day.slots
          .map((slot) => {
            const food =
              catalogFoods.find((f) => f.id === slot.foodId) || catalogFoods[0];
            const m = scaleFoodMacros(food, slot.servings);
            dayCal += m.calories;
            dayPro += m.protein;
            return `<tr>
              <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#FF4D3D;">${MEAL_TYPE_LABELS[slot.slotType]}</td>
              <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${food.name} (${slot.servings}x)</td>
              <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${m.calories} kcal</td>
              <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${m.protein}P · ${m.carbs}C · ${m.fat}F</td>
            </tr>`;
          })
          .join('');
        return `<div style="margin-bottom:16px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;break-inside:avoid;">
          <div style="background:#14213D;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;font-weight:700;">
            <span>${dayTitle} (${formatShortViDate(day.dateKey)})</span>
            <span>${dayCal} kcal · ${dayPro}g Đạm</span>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">${rows}</table>
        </div>`;
      })
      .join('');

    const shopHtml = Object.entries(groupedShopping)
      .map(([cat, items]) => {
        const list = items
          .map(
            (i) =>
              `<li style="padding:3px 0;display:flex;justify-content:space-between;"><span>☐ ${i.name}</span><strong>${i.amount} ${i.unit}</strong></li>`
          )
          .join('');
        return `<div style="margin-bottom:12px;"><h4 style="margin:0 0 6px;color:#2F6BFF;font-size:13px;">${cat}</h4><ul style="list-style:none;padding:0;margin:0;font-size:13px;">${list}</ul></div>`;
      })
      .join('');

    const docHtml = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Thực đơn tuần - Bếp Macro</title></head><body style="font-family:system-ui,-apple-system,sans-serif;color:#14213D;max-width:860px;margin:24px auto;padding:0 16px;">
      <h1 style="margin:0;">Bếp Macro — Thực đơn 7 ngày & Danh sách đi chợ</h1>
      <p style="color:#475569;margin:6px 0 20px;">Mục tiêu: ${profile.targetCalories} kcal/ngày (${profile.targetProtein}g Đạm · ${profile.targetCarbs}g Tinh bột · ${profile.targetFat}g Béo)</p>
      ${daysHtml}
      <h2 style="margin-top:24px;border-bottom:2px solid #14213D;padding-bottom:6px;">Danh sách đi chợ cả tuần</h2>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">${shopHtml}</div>
    </body></html>`;

    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bep-macro-thuc-don-tuan-${weeklyPlan.weekKey}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4 print:static print:inset-auto print:bg-white print:p-0 print:block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[94vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:overflow-visible print:border-0 print:shadow-none print:rounded-none">
        {/* Toolbar (hidden on print) */}
        <div className="no-print px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div>
            <h2
              id="pdf-preview-title"
              className="font-display text-2xl font-bold text-[#14213D] dark:text-white"
            >
              Xem trước bản in / PDF thực đơn tuần
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn &ldquo;Lưu dưới dạng PDF&rdquo; trong hộp thoại in để xuất file PDF chuẩn tiếng Việt.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-[#14213D] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-4 h-4" />
              Tải bản in
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D3D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e84233]"
            >
              <Printer className="w-4 h-4" />
              In / Lưu PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bản xem trước PDF"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Sheet Content */}
        <div className="p-5 sm:p-8 overflow-y-auto print:overflow-visible print:p-0 bg-white text-[#14213D] space-y-6">
          <div className="border-b-2 border-[#14213D] pb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-display text-3xl font-extrabold tracking-tight">
                Bếp Macro — Thực đơn 7 ngày
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Tuần bắt đầu {formatShortViDate(weeklyPlan.weekKey)} · Người dùng:{' '}
                <strong>{profile.displayName}</strong>
              </p>
            </div>
            <div className="text-right text-xs tabular-nums">
              <div className="font-bold text-sm text-[#FF4D3D]">
                Mục tiêu: {profile.targetCalories} kcal / ngày
              </div>
              <div className="text-slate-600">
                Đạm {profile.targetProtein}g · Tinh bột {profile.targetCarbs}g · Chất béo{' '}
                {profile.targetFat}g
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {weeklyPlan.days.map((day, idx) => {
              const dayName = VIETNAMESE_WEEKDAY_FULL[idx] || `Ngày ${idx + 1}`;
              let dayCal = 0;
              let dayPro = 0;
              const rows = day.slots.map((slot) => {
                const food =
                  catalogFoods.find((f) => f.id === slot.foodId) ||
                  catalogFoods[0];
                const m = scaleFoodMacros(food, slot.servings);
                dayCal += m.calories;
                dayPro += m.protein;
                return { slot, food, m };
              });

              return (
                <div
                  key={day.dateKey}
                  className="print-break-inside-avoid rounded-xl border border-slate-300 overflow-hidden"
                >
                  <div className="bg-[#14213D] text-white px-4 py-2 flex items-center justify-between text-xs font-bold">
                    <span>
                      {dayName} ({formatShortViDate(day.dateKey)})
                    </span>
                    <span className="tabular-nums">
                      {dayCal} kcal · {dayPro}g Đạm
                    </span>
                  </div>
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-200">
                      {rows.map(({ slot, food, m }) => (
                        <tr key={slot.slotType}>
                          <td className="py-2 px-3 font-semibold text-[#FF4D3D] w-24">
                            {MEAL_TYPE_LABELS[slot.slotType]}
                          </td>
                          <td className="py-2 px-3 font-medium">
                            {food.name}{' '}
                            <span className="text-slate-500">
                              ({slot.servings}x phần)
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-semibold">
                            {m.calories} kcal
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums text-slate-600">
                            {m.protein}P · {m.carbs}C · {m.fat}F
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>

          <div className="print-break-inside-avoid pt-4 border-t-2 border-[#14213D]">
            <h3 className="font-display text-2xl font-bold mb-3">
              Danh sách đi chợ gộp cả tuần ({weeklyShoppingItems.length} món)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Object.entries(groupedShopping).map(([cat, items]) => (
                <div key={cat} className="border border-slate-200 rounded-xl p-3">
                  <h4 className="text-xs font-bold text-[#2F6BFF] mb-2">{cat}</h4>
                  <ul className="space-y-1 text-xs">
                    {items.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center justify-between gap-2"
                      >
                        <span>
                          {item.checked ? '☑' : '☐'} {item.name}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {item.amount} {item.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 pt-2">
            Thông tin dinh dưỡng mang tính tham khảo cho người tập luyện và ăn kiêng lành mạnh, không thay thế tư vấn y tế.
          </p>
        </div>
      </div>
    </div>
  );
};
