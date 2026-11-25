import React, { useState } from 'react';
import { ArrowLeftRight, Lock } from 'lucide-react';
import { BodyProgressEntry } from '../types/nutrition';
import { formatShortViDate } from '../utils/nutrition';

interface BeforeAfterSliderProps {
  entriesWithPhotos: BodyProgressEntry[];
  resolvePhotoUrl: (entry: BodyProgressEntry) => string;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  entriesWithPhotos,
  resolvePhotoUrl,
}) => {
  const sortedAsc = [...entriesWithPhotos].sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  const [beforeId, setBeforeId] = useState<string>(sortedAsc[0]?.id || '');
  const [afterId, setAfterId] = useState<string>(
    sortedAsc[sortedAsc.length - 1]?.id || ''
  );
  const [sliderPos, setSliderPos] = useState<number>(50);

  if (sortedAsc.length < 2) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
        <ArrowLeftRight className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Cần ít nhất 2 ảnh tiến độ ở các mốc ngày khác nhau để kích hoạt thanh trượt so sánh Trước / Sau.
        </p>
        <p className="text-xs text-slate-400">
          Ảnh tiến độ luôn ở chế độ riêng tư mặc định, chỉ bạn xem được.
        </p>
      </div>
    );
  }

  const beforeEntry =
    sortedAsc.find((e) => e.id === beforeId) || sortedAsc[0];
  const afterEntry =
    sortedAsc.find((e) => e.id === afterId) || sortedAsc[sortedAsc.length - 1];

  const beforeSrc = resolvePhotoUrl(beforeEntry);
  const afterSrc = resolvePhotoUrl(afterEntry);

  const weightDiff =
    typeof beforeEntry.weightKg === 'number' &&
    typeof afterEntry.weightKg === 'number'
      ? Number((afterEntry.weightKg - beforeEntry.weightKg).toFixed(1))
      : null;

  const waistDiff =
    typeof beforeEntry.waistCm === 'number' &&
    typeof afterEntry.waistCm === 'number'
      ? Number((afterEntry.waistCm - beforeEntry.waistCm).toFixed(1))
      : null;

  return (
    <div className="space-y-4">
      {/* Selector Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Ảnh Trước (bên trái)
          </label>
          <select
            value={beforeEntry.id}
            onChange={(e) => setBeforeId(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold text-[#14213D] dark:text-white"
          >
            {sortedAsc.map((e) => (
              <option key={e.id} value={e.id}>
                {formatShortViDate(e.dateKey)}
                {e.weightKg ? ` · ${e.weightKg} kg` : ''}
                {e.waistCm ? ` · Eo ${e.waistCm} cm` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            Ảnh Sau (bên phải)
          </label>
          <select
            value={afterEntry.id}
            onChange={(e) => setAfterId(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs font-semibold text-[#14213D] dark:text-white"
          >
            {sortedAsc.map((e) => (
              <option key={e.id} value={e.id}>
                {formatShortViDate(e.dateKey)}
                {e.weightKg ? ` · ${e.weightKg} kg` : ''}
                {e.waistCm ? ` · Eo ${e.waistCm} cm` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Comparison Stage */}
      <div className="relative w-full max-w-xl mx-auto aspect-[3/4] sm:aspect-[4/3] rounded-2xl overflow-hidden bg-slate-900 select-none border border-slate-200 dark:border-slate-800">
        {/* Base Layer: After Photo */}
        {afterSrc && (
          <img
            src={afterSrc}
            alt={`Ảnh sau ngày ${afterEntry.dateKey}`}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Overlaid Clipped Layer: Before Photo */}
        {beforeSrc && (
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
          >
            <img
              src={beforeSrc}
              alt={`Ảnh trước ngày ${beforeEntry.dateKey}`}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        )}

        {/* Divider Line & Handle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg pointer-events-none"
          style={{ left: `${sliderPos}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white text-[#14213D] shadow-xl flex items-center justify-center border-2 border-[#FF4D3D]">
            <ArrowLeftRight className="w-4 h-4" />
          </div>
        </div>

        {/* Date Labels */}
        <div className="absolute top-3 left-3 rounded-lg bg-black/65 backdrop-blur-sm px-2.5 py-1 text-xs font-bold text-white tabular-nums pointer-events-none">
          Trước · {formatShortViDate(beforeEntry.dateKey)}
          {beforeEntry.weightKg ? ` (${beforeEntry.weightKg}kg)` : ''}
        </div>
        <div className="absolute top-3 right-3 rounded-lg bg-[#FF4D3D]/90 backdrop-blur-sm px-2.5 py-1 text-xs font-bold text-white tabular-nums pointer-events-none">
          Sau · {formatShortViDate(afterEntry.dateKey)}
          {afterEntry.weightKg ? ` (${afterEntry.weightKg}kg)` : ''}
        </div>

        {/* Invisible Range Input Covering Stage for Smooth Mouse & Touch Drag */}
        <input
          type="range"
          min={0}
          max={100}
          value={sliderPos}
          onChange={(e) => setSliderPos(Number(e.target.value))}
          aria-label="Kéo để so sánh ảnh trước và sau"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
        />
      </div>

      {/* Explicit Delta Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-1.5 text-slate-500">
          <Lock className="w-3.5 h-3.5 text-[#19B37A]" />
          <span>Ảnh riêng tư — chỉ chủ tài khoản xem được</span>
        </div>
        <div className="flex items-center gap-4 font-semibold tabular-nums">
          {weightDiff !== null && (
            <span>
              Cân nặng:{' '}
              <strong
                className={
                  weightDiff <= 0 ? 'text-[#19B37A]' : 'text-[#2F6BFF]'
                }
              >
                {weightDiff > 0 ? `+${weightDiff}` : weightDiff} kg
              </strong>
            </span>
          )}
          {waistDiff !== null && (
            <span>
              Vòng eo:{' '}
              <strong
                className={
                  waistDiff <= 0 ? 'text-[#19B37A]' : 'text-[#FF4D3D]'
                }
              >
                {waistDiff > 0 ? `+${waistDiff}` : waistDiff} cm
              </strong>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
