import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import {
  ALLERGY_OPTIONS,
  DIET_PREFERENCE_OPTIONS,
} from '../data/vietnameseFoods';
import { AllergenType, DietPreference } from '../types/nutrition';

interface DietAllergyPanelProps {
  dietPreferences: DietPreference[];
  allergies: AllergenType[];
  dislikedFoods: string[];
  onChange: (next: {
    dietPreferences: DietPreference[];
    allergies: AllergenType[];
    dislikedFoods: string[];
  }) => void;
  compact?: boolean;
}

export const DietAllergyPanel: React.FC<DietAllergyPanelProps> = ({
  dietPreferences,
  allergies,
  dislikedFoods,
  onChange,
  compact = false,
}) => {
  const [dislikeInput, setDislikeInput] = useState('');

  const toggleDiet = (diet: DietPreference) => {
    const exists = dietPreferences.includes(diet);
    const nextDiets = exists
      ? dietPreferences.filter((d) => d !== diet)
      : [...dietPreferences, diet];
    onChange({ dietPreferences: nextDiets, allergies, dislikedFoods });
  };

  const toggleAllergy = (allergen: AllergenType) => {
    const exists = allergies.includes(allergen);
    const nextAllergies = exists
      ? allergies.filter((a) => a !== allergen)
      : [...allergies, allergen];
    onChange({ dietPreferences, allergies: nextAllergies, dislikedFoods });
  };

  const handleAddDislike = () => {
    const val = dislikeInput.trim();
    if (!val) return;
    if (!dislikedFoods.includes(val)) {
      onChange({
        dietPreferences,
        allergies,
        dislikedFoods: [...dislikedFoods, val].slice(0, 30),
      });
    }
    setDislikeInput('');
  };

  const handleRemoveDislike = (item: string) => {
    onChange({
      dietPreferences,
      allergies,
      dislikedFoods: dislikedFoods.filter((d) => d !== item),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
          Chế độ ăn ưu tiên
        </span>
        <div
          className={`grid gap-2 ${
            compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {DIET_PREFERENCE_OPTIONS.map((opt) => {
            const active = dietPreferences.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleDiet(opt.value)}
                className={`min-h-[44px] text-left rounded-xl border px-3 py-2 transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'border-[#19B37A] bg-[#19B37A]/10 text-[#14213D] dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{opt.label}</div>
                  {!compact && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {opt.desc}
                    </div>
                  )}
                </div>
                {active && <Check className="w-4 h-4 text-[#19B37A] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
          Dị ứng cần loại trừ & cảnh báo
        </span>
        <div className="flex flex-wrap gap-2">
          {ALLERGY_OPTIONS.map((allergen) => {
            const active = allergies.includes(allergen);
            return (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleAllergy(allergen)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                  active
                    ? 'border-[#FF4D3D] bg-[#FF4D3D]/12 text-[#FF4D3D]'
                    : 'border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800/70 text-slate-600 dark:text-slate-300'
                }`}
              >
                {active ? `Tránh ${allergen}` : allergen}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
          Thực phẩm không ăn khác (tùy chọn)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={dislikeInput}
            onChange={(e) => setDislikeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddDislike();
              }
            }}
            placeholder="Ví dụ: cá hồi, nấm, hành..."
            className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
          />
          <button
            type="button"
            onClick={handleAddDislike}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm
          </button>
        </div>
        {dislikedFoods.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {dislikedFoods.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleRemoveDislike(item)}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <span>{item}</span>
                <X className="w-3 h-3 text-slate-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
