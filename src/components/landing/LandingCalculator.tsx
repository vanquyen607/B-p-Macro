import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Calculator, Droplets, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from '../../data/vietnameseFoods';
import { ActivityLevel, Gender, GoalType } from '../../types/nutrition';
import { calculateNutritionTargets } from '../../utils/nutrition';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

export interface CalculatorDraft {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
}

interface LandingCalculatorProps {
  onSaveAndCreateMenu: (draft: CalculatorDraft) => void;
}

function useAnimatedNumber(
  target: number,
  durationMs: number,
  enabled: boolean
): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (!enabled) {
      setDisplay(target);
      return;
    }
    const startVal = display;
    if (startVal === target) return;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, enabled, durationMs]);

  return display;
}

export const LandingCalculator: React.FC<LandingCalculatorProps> = ({
  onSaveAndCreateMenu,
}) => {
  const { shouldReduceMotion } = useLandingCapabilities();
  const calcCfg = LANDING_MOTION_CONFIG.calculator;
  const animateCalc =
    LANDING_MOTION_CONFIG.effects.calculatorAnimations && !shouldReduceMotion;

  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState<number>(26);
  const [heightCm, setHeightCm] = useState<number>(172);
  const [weightKg, setWeightKg] = useState<number>(68);
  // Raw text mirrors so the number fields can be cleared and retyped freely
  // (a number-state controlled input snaps back the moment it is emptied).
  const [ageText, setAgeText] = useState<string>(String(age));
  const [heightText, setHeightText] = useState<string>(String(heightCm));
  const [weightText, setWeightText] = useState<string>(String(weightKg));
  const [activityLevel, setActivityLevel] =
    useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<GoalType>('cut');
  const [settlePulseKey, setSettlePulseKey] = useState<number>(0);
  const mountedRef = useRef(false);

  const safeAge = Math.max(14, Math.min(90, age || 26));
  const safeHeight = Math.max(120, Math.min(230, heightCm || 170));
  const safeWeight = Math.max(35, Math.min(220, weightKg || 65));

  const targets = useMemo(() => {
    const goalMeta = GOAL_OPTIONS.find((g) => g.value === goal);
    return calculateNutritionTargets({
      gender,
      age: safeAge,
      heightCm: safeHeight,
      weightKg: safeWeight,
      activityLevel,
      goal,
      proteinPerKg: goalMeta?.defaultProteinPerKg || 2.0,
    });
  }, [gender, safeAge, safeHeight, safeWeight, activityLevel, goal]);

  // Nhấn nhẹ khi hoàn tất tính toán lại thông số (debounced 220ms để tránh giật khi đang gõ)
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (!animateCalc) return;
    const t = window.setTimeout(() => {
      setSettlePulseKey((k) => k + 1);
    }, 220);
    return () => window.clearTimeout(t);
  }, [targets.targetCalories, targets.targetProtein, animateCalc]);

  const animatedCalories = useAnimatedNumber(
    targets.targetCalories,
    calcCfg.counterDurationMs,
    animateCalc
  );
  const animatedProtein = useAnimatedNumber(
    targets.targetProtein,
    calcCfg.counterDurationMs,
    animateCalc
  );
  const animatedCarbs = useAnimatedNumber(
    targets.targetCarbs,
    calcCfg.counterDurationMs,
    animateCalc
  );
  const animatedFat = useAnimatedNumber(
    targets.targetFat,
    calcCfg.counterDurationMs,
    animateCalc
  );
  const animatedBmr = useAnimatedNumber(
    targets.bmr,
    calcCfg.counterDurationMs,
    animateCalc
  );
  const animatedTdee = useAnimatedNumber(
    targets.tdee,
    calcCfg.counterDurationMs,
    animateCalc
  );

  // Macro calorie distribution for segmented circular ring
  const proteinKcal = targets.targetProtein * 4;
  const carbsKcal = targets.targetCarbs * 4;
  const fatKcal = targets.targetFat * 9;
  const totalMacroKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal);

  const pShare = proteinKcal / totalMacroKcal;
  const cShare = carbsKcal / totalMacroKcal;
  const fShare = fatKcal / totalMacroKcal;

  const ringRadius = 66;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const pLen = ringCircumference * pShare;
  const cLen = ringCircumference * cShare;
  const fLen = ringCircumference * fShare;

  const inputBaseClass =
    'w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 font-display text-lg font-bold tabular-nums text-[#14213D] dark:text-white transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:border-[#2F6BFF]';

  return (
    <section
      id="may-tinh-macro"
      className="py-16 sm:py-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2F6BFF] dark:text-blue-400">
            <Calculator className="w-4 h-4" />
            <span>Dùng thử ngay không cần đăng ký</span>
          </div>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
            Máy tính calo &amp; macro theo thể trạng của bạn
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Điều chỉnh thông số bên dưới để xem ngay mức calo, đạm, tinh bột và chất béo phù hợp mục tiêu.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Form Controls */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-5 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <motion.button
                      key={g.value}
                      type="button"
                      whileTap={animateCalc ? { scale: 0.97 } : undefined}
                      onClick={() => setGender(g.value)}
                      className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] ${
                        gender === g.value
                          ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                          : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                      }`}
                    >
                      {g.label}
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="calc-age"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                  >
                    Tuổi
                  </label>
                  <input
                    id="calc-age"
                    type="number"
                    inputMode="numeric"
                    min={14}
                    max={90}
                    value={ageText}
                    onChange={(e) => {
                      setAgeText(e.target.value);
                      const n = Number(e.target.value);
                      if (e.target.value.trim() !== '' && Number.isFinite(n)) setAge(n);
                    }}
                    onBlur={() => {
                      const n = Number(ageText);
                      setAgeText(ageText.trim() !== '' && Number.isFinite(n) ? String(n) : String(age));
                    }}
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="calc-height"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                  >
                    Cao (cm)
                  </label>
                  <input
                    id="calc-height"
                    type="number"
                    inputMode="numeric"
                    min={120}
                    max={230}
                    value={heightText}
                    onChange={(e) => {
                      setHeightText(e.target.value);
                      const n = Number(e.target.value);
                      if (e.target.value.trim() !== '' && Number.isFinite(n)) setHeightCm(n);
                    }}
                    onBlur={() => {
                      const n = Number(heightText);
                      setHeightText(heightText.trim() !== '' && Number.isFinite(n) ? String(n) : String(heightCm));
                    }}
                    className={inputBaseClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="calc-weight"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                  >
                    Nặng (kg)
                  </label>
                  <input
                    id="calc-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={35}
                    max={220}
                    value={weightText}
                    onChange={(e) => {
                      setWeightText(e.target.value);
                      const n = Number(e.target.value);
                      if (e.target.value.trim() !== '' && Number.isFinite(n)) setWeightKg(n);
                    }}
                    onBlur={() => {
                      const n = Number(weightText);
                      setWeightText(weightText.trim() !== '' && Number.isFinite(n) ? String(n) : String(weightKg));
                    }}
                    className={inputBaseClass}
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="calc-activity"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Mức độ vận động hàng tuần
              </label>
              <select
                id="calc-activity"
                value={activityLevel}
                onChange={(e) =>
                  setActivityLevel(e.target.value as ActivityLevel)
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm font-medium text-[#14213D] dark:text-white transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:border-[#2F6BFF]"
              >
                {ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.desc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Mục tiêu hiện tại
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {GOAL_OPTIONS.map((g) => (
                  <motion.button
                    key={g.value}
                    type="button"
                    whileTap={animateCalc ? { scale: 0.98 } : undefined}
                    onClick={() => setGoal(g.value)}
                    className={`min-h-[60px] text-left rounded-xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] ${
                      goal === g.value
                        ? 'border-[#FF4D3D] bg-[#FF4D3D]/8 dark:bg-[#FF4D3D]/15'
                        : 'border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#14213D] dark:text-white">
                      {g.label}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {g.desc}
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Macro Ring & Action Result */}
          <div className="lg:col-span-5 rounded-2xl bg-[#14213D] text-white dark:bg-slate-900 border border-[#14213D] dark:border-slate-800 p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
              {/* Animated 3-segment SVG Donut Ring + subtle settle pulse */}
              <motion.div
                key={settlePulseKey}
                animate={
                  animateCalc && settlePulseKey > 0
                    ? { scale: [1, calcCfg.settlePulseScale, 1] }
                    : undefined
                }
                transition={{
                  duration: 0.34,
                  ease: LANDING_MOTION_CONFIG.easings.expoOut,
                }}
                className="relative w-40 h-40 shrink-0 flex items-center justify-center will-change-transform"
                role="img"
                aria-label={`Biểu đồ phân bổ macro: ${targets.targetCalories} kcal, ${targets.targetProtein}g đạm, ${targets.targetCarbs}g tinh bột, ${targets.targetFat}g chất béo`}
              >
                <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                  <circle
                    cx="80"
                    cy="80"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="12"
                  />
                  <motion.circle
                    cx="80"
                    cy="80"
                    r={ringRadius}
                    fill="none"
                    stroke="#2F6BFF"
                    strokeWidth="12"
                    strokeDasharray={`${pLen} ${ringCircumference}`}
                    strokeDashoffset={0}
                    animate={{ strokeDasharray: `${pLen} ${ringCircumference}` }}
                    transition={
                      animateCalc
                        ? {
                            duration: calcCfg.ringDurationSec,
                            ease: LANDING_MOTION_CONFIG.easings.expoOut,
                          }
                        : { duration: 0 }
                    }
                  />
                  <motion.circle
                    cx="80"
                    cy="80"
                    r={ringRadius}
                    fill="none"
                    stroke="#FFA400"
                    strokeWidth="12"
                    strokeDasharray={`${cLen} ${ringCircumference}`}
                    strokeDashoffset={-pLen}
                    animate={{
                      strokeDasharray: `${cLen} ${ringCircumference}`,
                      strokeDashoffset: -pLen,
                    }}
                    transition={
                      animateCalc
                        ? {
                            duration: calcCfg.ringDurationSec,
                            ease: LANDING_MOTION_CONFIG.easings.expoOut,
                          }
                        : { duration: 0 }
                    }
                  />
                  <motion.circle
                    cx="80"
                    cy="80"
                    r={ringRadius}
                    fill="none"
                    stroke="#19B37A"
                    strokeWidth="12"
                    strokeDasharray={`${fLen} ${ringCircumference}`}
                    strokeDashoffset={-(pLen + cLen)}
                    animate={{
                      strokeDasharray: `${fLen} ${ringCircumference}`,
                      strokeDashoffset: -(pLen + cLen),
                    }}
                    transition={
                      animateCalc
                        ? {
                            duration: calcCfg.ringDurationSec,
                            ease: LANDING_MOTION_CONFIG.easings.expoOut,
                          }
                        : { duration: 0 }
                    }
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-medium text-slate-300">
                    Mục tiêu ngày
                  </span>
                  <span className="font-display text-4xl font-extrabold tabular-nums text-white leading-none mt-0.5">
                    {animatedCalories}
                  </span>
                  <span className="text-xs text-slate-300 mt-0.5">kcal</span>
                </div>
              </motion.div>

              <div className="w-full space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-300 border-b border-white/10 pb-2">
                  <span>BMR / TDEE duy trì</span>
                  <span className="font-display text-base font-bold tabular-nums text-white">
                    {animatedBmr} / {animatedTdee} kcal
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      label: 'Đạm',
                      val: animatedProtein,
                      share: pShare,
                      textColor: '#6E9BFF',
                      barColor: '#2F6BFF',
                    },
                    {
                      label: 'Tinh bột',
                      val: animatedCarbs,
                      share: cShare,
                      textColor: '#FFC247',
                      barColor: '#FFA400',
                    },
                    {
                      label: 'Chất béo',
                      val: animatedFat,
                      share: fShare,
                      textColor: '#41D99C',
                      barColor: '#19B37A',
                    },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl bg-white/10 p-2.5">
                      <div
                        className="text-[11px] font-semibold"
                        style={{ color: m.textColor }}
                      >
                        {m.label}
                      </div>
                      <div className="font-display text-2xl font-extrabold tabular-nums text-white">
                        {m.val}g
                      </div>
                      <div className="mt-1.5 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          animate={{ scaleX: m.share }}
                          transition={
                            animateCalc
                              ? {
                                  duration: calcCfg.ringDurationSec,
                                  ease: LANDING_MOTION_CONFIG.easings.expoOut,
                                }
                              : { duration: 0 }
                          }
                          className="h-full w-full origin-left rounded-full"
                          style={{ backgroundColor: m.barColor }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-[#6E9BFF]" />
                    Nước khuyến nghị (35ml/kg)
                  </span>
                  <span className="font-display text-base font-bold tabular-nums text-white">
                    {(targets.waterTargetMl / 1000).toFixed(2)} lít
                  </span>
                </div>
              </div>
            </div>

            {targets.wasFloored && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-500/15 border border-amber-400/30 p-3 text-xs text-amber-200">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Hệ thống tự động giữ mức tối thiểu an toàn (
                  {targets.minCaloriesFloor} kcal/ngày) để không gợi ý ăn quá thấp.
                </span>
              </div>
            )}

            <motion.button
              type="button"
              whileHover={animateCalc ? { y: -1 } : undefined}
              whileTap={animateCalc ? { scale: 0.985 } : undefined}
              data-cursor="cta"
              onClick={() =>
                onSaveAndCreateMenu({
                  gender,
                  age: safeAge,
                  heightCm: safeHeight,
                  weightKg: safeWeight,
                  activityLevel,
                  goal,
                })
              }
              className="group relative overflow-hidden w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] hover:bg-[#e84233] px-5 py-3 text-sm sm:text-base font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
            >
              <span>Lưu kết quả và tạo thực đơn</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </motion.button>
          </div>
        </div>
      </div>
    </section>
  );
};
