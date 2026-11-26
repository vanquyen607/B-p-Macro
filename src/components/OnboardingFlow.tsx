import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Flame,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from '../data/vietnameseFoods';
import {
  ActivityLevel,
  AllergenType,
  DietPreference,
  Gender,
  GoalType,
  UserProfile,
} from '../types/nutrition';
import {
  birthDateFromAge,
  calculateAgeFromBirthDate,
  calculateNutritionTargets,
  getDateKey,
} from '../utils/nutrition';
import { DietAllergyPanel } from './DietAllergyPanel';
import { CalculatorDraft } from './landing/LandingCalculator';
import { NutritionSourcesModal } from './legal/NutritionSourcesView';

interface OnboardingFlowProps {
  initialProfile?: UserProfile | null;
  prefillDraft?: CalculatorDraft | null;
  onComplete: (
    profile: Omit<
      UserProfile,
      'uid' | 'email' | 'displayName' | 'createdAt' | 'updatedAt'
    > & { displayName: string }
  ) => void;
  onOpenAuth?: () => void;
  onBackHome?: () => void;
  isEditing?: boolean;
  onCancelEdit?: () => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialProfile,
  prefillDraft,
  onComplete,
  onOpenAuth,
  onBackHome,
  isEditing = false,
  onCancelEdit,
}) => {
  const todayKey = getDateKey();
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName || 'Bạn tập'
  );
  const [gender, setGender] = useState<Gender>(
    prefillDraft?.gender || initialProfile?.gender || 'male'
  );
  const [birthDate, setBirthDate] = useState<string>(() => {
    if (prefillDraft?.age) return birthDateFromAge(prefillDraft.age);
    if (initialProfile?.birthDate) return initialProfile.birthDate;
    if (initialProfile?.age) return birthDateFromAge(initialProfile.age);
    return birthDateFromAge(26);
  });

  const age = useMemo(() => calculateAgeFromBirthDate(birthDate), [birthDate]);

  const [heightCm, setHeightCm] = useState<number>(
    prefillDraft?.heightCm || initialProfile?.heightCm || 172
  );
  const [weightKg, setWeightKg] = useState<number>(
    prefillDraft?.weightKg || initialProfile?.weightKg || 68
  );
  // Raw text mirrors for the height/weight inputs: a number-state controlled
  // input snaps back to a fallback value the moment it is emptied, so the user
  // can never clear the field to retype. Keep the typed text as-is and only
  // push parsed numbers into heightCm/weightKg while the text is valid.
  const [heightText, setHeightText] = useState<string>(String(heightCm));
  const [weightText, setWeightText] = useState<string>(String(weightKg));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    prefillDraft?.activityLevel || initialProfile?.activityLevel || 'moderate'
  );
  const initialGoal: GoalType =
    prefillDraft?.goal || initialProfile?.goal || 'cut';
  const [goal, setGoal] = useState<GoalType>(initialGoal);
  const defaultProt =
    GOAL_OPTIONS.find((g) => g.value === initialGoal)?.defaultProteinPerKg || 2.0;
  const [proteinPerKg, setProteinPerKg] = useState<number>(
    prefillDraft
      ? defaultProt
      : initialProfile?.proteinPerKg || defaultProt
  );
  const [isPregnantOrNursing, setIsPregnantOrNursing] = useState<boolean>(
    initialProfile?.isPregnantOrNursing || false
  );
  const [hasChronicCondition, setHasChronicCondition] = useState<boolean>(
    initialProfile?.hasChronicCondition || false
  );
  const [warningAck, setWarningAck] = useState<boolean>(
    initialProfile?.healthWarningAcknowledged || false
  );
  const [ackError, setAckError] = useState<string>('');

  const [dietPreferences, setDietPreferences] = useState<DietPreference[]>(
    initialProfile?.dietPreferences || []
  );
  const [allergies, setAllergies] = useState<AllergenType[]>(
    initialProfile?.allergies || []
  );
  const [dislikedFoods, setDislikedFoods] = useState<string[]>(
    initialProfile?.dislikedFoods || []
  );
  const [sourcesOpen, setSourcesOpen] = useState(false);

  const isMinor = age < 18;
  const hasHealthRestriction =
    isMinor || isPregnantOrNursing || hasChronicCondition;

  // Automatically disable calorie-deficit ('cut') when age < 18, pregnant/nursing, or chronic condition is selected
  useEffect(() => {
    if (hasHealthRestriction && goal === 'cut') {
      setGoal('maintain');
      const maintainProt =
        GOAL_OPTIONS.find((g) => g.value === 'maintain')?.defaultProteinPerKg ||
        1.9;
      setProteinPerKg(maintainProt);
    }
  }, [hasHealthRestriction, goal]);

  const targets = useMemo(
    () =>
      calculateNutritionTargets({
        gender,
        age,
        heightCm,
        weightKg,
        activityLevel,
        goal,
        proteinPerKg,
      }),
    [gender, age, heightCm, weightKg, activityLevel, goal, proteinPerKg]
  );

  const needsAcknowledgementPrompt =
    hasHealthRestriction && !initialProfile?.healthWarningAcknowledged;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (needsAcknowledgementPrompt && !warningAck) {
      setAckError(
        'Vui lòng tích xác nhận đã đọc khuyến cáo an toàn sức khỏe trước khi tiếp tục.'
      );
      return;
    }

    const safeGoal: GoalType =
      hasHealthRestriction && goal === 'cut' ? 'maintain' : goal;

    onComplete({
      displayName: displayName.trim() || 'Bạn tập',
      gender,
      age,
      birthDate,
      heightCm,
      weightKg,
      activityLevel,
      goal: safeGoal,
      proteinPerKg: targets.proteinPerKg,
      isPregnantOrNursing,
      hasChronicCondition,
      healthWarningAcknowledged: hasHealthRestriction
        ? Boolean(warningAck || initialProfile?.healthWarningAcknowledged)
        : false,
      termsAcceptedAt: initialProfile?.termsAcceptedAt,
      bodyPhotoConsentAt: initialProfile?.bodyPhotoConsentAt,
      dietPreferences,
      allergies,
      dislikedFoods,
      bmr: targets.bmr,
      tdee: targets.tdee,
      targetCalories: targets.targetCalories,
      targetProtein: targets.targetProtein,
      targetCarbs: targets.targetCarbs,
      targetFat: targets.targetFat,
      waterTargetMl: targets.waterTargetMl,
      onboardingCompleted: true,
      streakCount: initialProfile?.streakCount || 0,
      lastLoggedDate: initialProfile?.lastLoggedDate || '',
    });
  };

  return (
    <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {!isEditing && (
          <header className="flex items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
            {onBackHome ? (
              <button
                type="button"
                onClick={onBackHome}
                className="font-display text-3xl font-extrabold tracking-tight text-[#14213D] dark:text-white whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity"
                aria-label="Quay lại trang chủ Bếp Macro"
              >
                Bếp Macro
              </button>
            ) : (
              <div className="font-display text-3xl font-extrabold tracking-tight text-[#14213D] dark:text-white whitespace-nowrap shrink-0">
                Bếp Macro
              </div>
            )}
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-[#14213D] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <UserCheck className="w-4 h-4 text-[#2F6BFF]" />
                Đã có tài khoản? Đăng nhập
              </button>
            )}
          </header>
        )}

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6"
          >
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
                {isEditing
                  ? 'Cập nhật thông số & mục tiêu'
                  : 'Thiết lập lộ trình dinh dưỡng cá nhân'}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Công thức Mifflin-St Jeor tự động tính calo duy trì, phân bổ Macro và áp dụng các ngưỡng bảo vệ sức khỏe.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Tên gọi của bạn
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm font-medium text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Giới tính sinh học
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: 'male', label: 'Nam' },
                      { value: 'female', label: 'Nữ' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => {
                        setGender(g.value);
                        if (g.value === 'male') setIsPregnantOrNursing(false);
                      }}
                      className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                        gender === g.value
                          ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                          : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="onboarding-birth-date"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Ngày sinh
                  </label>
                  <span className="text-[11px] font-bold text-[#2F6BFF] tabular-nums">
                    {age} tuổi
                  </span>
                </div>
                <input
                  id="onboarding-birth-date"
                  type="date"
                  required
                  min="1920-01-01"
                  max={todayKey}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-sm font-bold tabular-nums text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Chiều cao (cm)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={100}
                  max={250}
                  required
                  value={heightText}
                  onChange={(e) => {
                    setHeightText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) {
                      setHeightCm(n);
                    }
                  }}
                  onBlur={() => {
                    const n = Number(heightText);
                    setHeightText(
                      heightText.trim() !== '' && Number.isFinite(n)
                        ? String(n)
                        : String(heightCm)
                    );
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-base font-display font-bold tabular-nums text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Cân nặng (kg)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={30}
                  max={250}
                  required
                  value={weightText}
                  onChange={(e) => {
                    setWeightText(e.target.value);
                    const n = Number(e.target.value);
                    if (e.target.value.trim() !== '' && Number.isFinite(n)) {
                      setWeightKg(n);
                    }
                  }}
                  onBlur={() => {
                    const n = Number(weightText);
                    setWeightText(
                      weightText.trim() !== '' && Number.isFinite(n)
                        ? String(n)
                        : String(weightKg)
                    );
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-base font-display font-bold tabular-nums text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
                />
              </div>
            </div>

            {/* Health Status Gate */}
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kiểm tra an toàn sức khỏe (để bảo vệ thể trạng của bạn)
              </span>

              {gender === 'female' && (
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPregnantOrNursing}
                    onChange={(e) => {
                      setIsPregnantOrNursing(e.target.checked);
                      if (e.target.checked) setWarningAck(false);
                    }}
                    className="mt-0.5 h-4 w-4 rounded accent-[#FF4D3D]"
                  />
                  <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tôi đang mang thai hoặc cho con bú (cần chế độ dinh dưỡng riêng, tạm khóa mục tiêu giảm cân).
                  </span>
                </label>
              )}

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasChronicCondition}
                  onChange={(e) => {
                    setHasChronicCondition(e.target.checked);
                    if (e.target.checked) setWarningAck(false);
                  }}
                  className="mt-0.5 h-4 w-4 rounded accent-[#FF4D3D]"
                />
                <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Tôi đang có bệnh nền (tim mạch, tiểu đường, huyết áp, thận, rối loạn ăn uống, v.v.).
                </span>
              </label>

              {hasHealthRestriction && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1 leading-relaxed">
                      {isMinor && (
                        <p>
                          <strong>Lưu ý độ tuổi dưới 18:</strong> Cơ thể đang trong giai đoạn phát triển, không nên tự ý ăn thâm hụt calo. Hãy trao đổi với phụ huynh và bác sĩ/chuyên gia dinh dưỡng trước khi thay đổi chế độ ăn. Mục tiêu giảm cân đã được tự động tắt.
                        </p>
                      )}
                      {(isPregnantOrNursing || hasChronicCondition) && (
                        <p>
                          <strong>Khuyến cáo y khoa:</strong> Với phụ nữ mang thai/cho con bú hoặc người có bệnh nền, nhu cầu năng lượng và vi chất mang tính đặc thù. Vui lòng hỏi ý kiến bác sĩ điều trị trước khi áp dụng thực đơn; ứng dụng đã tạm tắt mục tiêu thâm hụt calo giảm cân.
                        </p>
                      )}
                    </div>
                  </div>

                  {needsAcknowledgementPrompt && (
                    <label className="flex items-start gap-2.5 pt-2 border-t border-amber-200 dark:border-amber-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={warningAck}
                        onChange={(e) => {
                          setWarningAck(e.target.checked);
                          if (e.target.checked) setAckError('');
                        }}
                        className="mt-0.5 h-4 w-4 rounded accent-[#FF4D3D]"
                      />
                      <span className="font-semibold">
                        Tôi đã đọc và hiểu khuyến cáo an toàn này (chỉ hiện một lần).
                      </span>
                    </label>
                  )}

                  {ackError && (
                    <p className="text-red-700 dark:text-red-300 font-semibold">
                      {ackError}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Mức độ vận động hàng tuần
              </span>
              <div className="space-y-2">
                {ACTIVITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setActivityLevel(opt.value)}
                    className={`w-full min-h-[48px] text-left rounded-xl border px-3.5 py-2.5 transition-colors flex items-center justify-between gap-3 ${
                      activityLevel === opt.value
                        ? 'border-[#2F6BFF] bg-[#2F6BFF]/8 dark:bg-[#2F6BFF]/15'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#14213D] dark:text-white">
                        {opt.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {opt.desc}
                      </div>
                    </div>
                    {activityLevel === opt.value && (
                      <Check className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Mục tiêu hiện tại
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {GOAL_OPTIONS.map((g) => {
                  const isDisabledCut = g.value === 'cut' && hasHealthRestriction;
                  return (
                    <button
                      key={g.value}
                      type="button"
                      disabled={isDisabledCut}
                      onClick={() => {
                        if (isDisabledCut) return;
                        setGoal(g.value);
                        setProteinPerKg(g.defaultProteinPerKg);
                      }}
                      className={`min-h-[64px] text-left rounded-xl border p-3 transition-colors ${
                        isDisabledCut
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 opacity-55 cursor-not-allowed'
                          : goal === g.value
                          ? 'border-[#FF4D3D] bg-[#FF4D3D]/8 dark:bg-[#FF4D3D]/15'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-sm font-bold text-[#14213D] dark:text-white">
                        <span>{g.label}</span>
                        {isDisabledCut && (
                          <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        )}
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {isDisabledCut
                          ? 'Tạm tắt vì lý do an toàn sức khỏe/độ tuổi'
                          : g.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Mức đạm mục tiêu (khuyến nghị 1.8 – 2.2 g/kg)
                </label>
                <span className="font-display text-lg font-bold tabular-nums text-[#2F6BFF]">
                  {proteinPerKg.toFixed(1)} g/kg
                </span>
              </div>
              <input
                type="range"
                min={1.8}
                max={2.2}
                step={0.1}
                value={proteinPerKg}
                onChange={(e) => setProteinPerKg(Number(e.target.value))}
                className="w-full accent-[#2F6BFF]"
              />
            </div>

            {/* Diet & Allergy Filter Setup */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <DietAllergyPanel
                dietPreferences={dietPreferences}
                allergies={allergies}
                dislikedFoods={dislikedFoods}
                compact
                onChange={(next) => {
                  setDietPreferences(next.dietPreferences);
                  setAllergies(next.allergies);
                  setDislikedFoods(next.dislikedFoods);
                }}
              />
            </div>

            <div className="flex items-center gap-3 pt-1">
              {isEditing && onCancelEdit && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
              )}
              <button
                type="submit"
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-6 py-3 text-sm font-bold text-white hover:bg-[#e84233] transition-colors"
              >
                {isEditing ? 'Lưu mục tiêu mới' : 'Bắt đầu hành trình'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <aside className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Dự kiến mục tiêu mỗi ngày
              </span>
              <Flame className="w-5 h-5 text-[#FF4D3D]" />
            </div>

            <div>
              <div className="font-display text-6xl font-extrabold tabular-nums text-[#14213D] dark:text-white leading-none">
                {targets.targetCalories}
              </div>
              <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                kcal / ngày · BMR {targets.bmr} · TDEE {targets.tdee}
              </div>
            </div>

            {targets.wasFloored && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
                Đã tự động giữ ở mức tối thiểu an toàn ({targets.minCaloriesFloor} kcal/ngày) để bảo vệ sức khỏe và khối cơ.
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <div className="text-xs font-semibold text-[#2F6BFF]">Đạm</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#14213D] dark:text-white mt-0.5">
                  {targets.targetProtein}g
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {targets.proteinPerKg} g/kg
                </div>
              </div>
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <div className="text-xs font-semibold text-[#FFA400]">Tinh bột</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#14213D] dark:text-white mt-0.5">
                  {targets.targetCarbs}g
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Năng lượng tập
                </div>
              </div>
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <div className="text-xs font-semibold text-[#19B37A]">Chất béo</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#14213D] dark:text-white mt-0.5">
                  {targets.targetFat}g
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  ~25% calo
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 px-4 py-3 text-sm">
              <span className="text-slate-600 dark:text-slate-300">
                Nước uống mục tiêu
              </span>
              <span className="font-display text-xl font-bold tabular-nums text-[#2F6BFF]">
                {(targets.waterTargetMl / 1000).toFixed(2)} lít/ngày
              </span>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#19B37A]" />
                <span>
                  Ứng dụng mang tính tham khảo cho người tập luyện và ăn kiêng lành mạnh, không thay thế tư vấn y khoa của bác sĩ hoặc chuyên gia dinh dưỡng.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSourcesOpen(true)}
                className="text-xs font-semibold text-[#2F6BFF] hover:underline underline-offset-2"
              >
                Xem nguồn dữ liệu dinh dưỡng &amp; công thức tính
              </button>
            </div>
          </aside>
        </div>
      </div>

      <NutritionSourcesModal
        open={sourcesOpen}
        onClose={() => setSourcesOpen(false)}
      />
    </div>
  );
};
