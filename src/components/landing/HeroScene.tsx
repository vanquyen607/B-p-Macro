import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, Utensils } from 'lucide-react';
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { usePublicConfig } from '../../services/publicConfig';
import {
  LANDING_MOTION_CONFIG,
  useAnimatedCounter,
  useInViewport,
  useLandingCapabilities,
} from './motionConfig';

export interface HeroSceneProps {
  onStartFree: () => void;
  hasGuestProfile: boolean;
  onContinueGuest: () => void;
}

const FOOD_IMG_CHICKEN =
  '/src/assets/images/com_gao_lut_uc_ga_1795139235596.jpg';
const FOOD_IMG_SPREAD =
  '/src/assets/images/og_bep_macro_share_1795139235985.jpg';
const FOOD_IMG_SALMON =
  '/src/assets/images/ca_hoi_gao_lut_1795137205238.jpg';

const SAMPLE_MACROS = [
  {
    label: 'Đạm',
    current: 118,
    target: 140,
    pct: 0.84,
    color: '#2F6BFF',
    track: 'rgba(47,107,255,0.16)',
  },
  {
    label: 'Tinh bột',
    current: 165,
    target: 210,
    pct: 0.78,
    color: '#FFA400',
    track: 'rgba(255,164,0,0.18)',
  },
  {
    label: 'Chất béo',
    current: 44,
    target: 58,
    pct: 0.76,
    color: '#19B37A',
    track: 'rgba(25,179,122,0.16)',
  },
];

const HERO_CALLOUT_CHIPS = [
  {
    id: 'protein-chip',
    label: 'Đạm 42g',
    sub: 'Cơm gạo lứt ức gà',
    accent: '#2F6BFF',
    positionClass: 'hidden md:flex -left-10 top-8',
    floatY: [-5, 5, -5],
    duration: 5.4,
    delay: 0.1,
  },
  {
    id: 'kcal-chip',
    label: '520 kcal',
    sub: 'Cá hồi áp chảo',
    accent: '#FF4D3D',
    positionClass: 'hidden md:flex -right-8 top-44',
    floatY: [6, -6, 6],
    duration: 6.2,
    delay: 0.5,
  },
  {
    id: 'fat-chip',
    label: 'Béo 14g',
    sub: 'Cân bằng bữa trưa',
    accent: '#19B37A',
    positionClass: 'hidden lg:flex right-6 -bottom-5',
    floatY: [-4, 6, -4],
    duration: 5.8,
    delay: 0.3,
  },
];

interface MagneticButtonProps {
  label: string;
  onClick: () => void;
  enabled: boolean;
}

const MagneticPrimaryCTA: React.FC<MagneticButtonProps> = ({
  label,
  onClick,
  enabled,
}) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.6 });
  const springY = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.6 });
  const [hovered, setHovered] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!enabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const maxOffset = LANDING_MOTION_CONFIG.hero.magneticMaxPx;
    const strength = LANDING_MOTION_CONFIG.hero.magneticStrength;
    rawX.set(Math.max(-maxOffset, Math.min(maxOffset, dx * strength)));
    rawY.set(Math.max(-maxOffset, Math.min(maxOffset, dy * strength)));
  };

  const resetPointer = () => {
    rawX.set(0);
    rawY.set(0);
    setHovered(false);
  };

  return (
    <motion.button
      ref={btnRef}
      type="button"
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={resetPointer}
      onBlur={resetPointer}
      style={enabled ? { x: springX, y: springY } : undefined}
      whileTap={enabled ? { scale: 0.98 } : undefined}
      data-cursor="cta"
      className="group relative overflow-hidden min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] hover:bg-[#e84233] px-6 py-3 text-sm sm:text-base font-bold text-white shadow-lg shadow-[#FF4D3D]/25 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1120] will-change-transform"
    >
      {/* Ánh sáng quét ngang (chỉ dùng transform + opacity) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-500 ease-out ${
          hovered ? 'translate-x-[260%] opacity-100' : '-translate-x-[140%] opacity-0'
        }`}
      />
      <span className="relative z-10">{label}</span>
      <ArrowRight className="relative z-10 w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </motion.button>
  );
};

export const HeroScene: React.FC<HeroSceneProps> = ({
  onStartFree,
  hasGuestProfile,
  onContinueGuest,
}) => {
  const heroRef = useRef<HTMLElement | null>(null);
  const { shouldReduceMotion, hasFinePointer, isMobile } =
    useLandingCapabilities();
  const isInView = useInViewport(heroRef, '150px');
  const { effects, hero: heroCfg, easings } = LANDING_MOTION_CONFIG;

  const {
    landingCms: { hero: heroCopy },
  } = usePublicConfig();

  const [spreadBroken, setSpreadBroken] = useState(false);
  const [dishBroken, setDishBroken] = useState(false);
  const [salmonBroken, setSalmonBroken] = useState(false);

  // Pointer-reactive gradient mesh (zero React re-renders per mousemove)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothPointerX = useSpring(pointerX, { stiffness: 60, damping: 22 });
  const smoothPointerY = useSpring(pointerY, { stiffness: 60, damping: 22 });

  const canMeshAnimate =
    effects.heroGradientMesh && !shouldReduceMotion && isInView;
  const canMouseReact = canMeshAnimate && hasFinePointer && !isMobile;
  const canParallax = effects.heroParallax && !shouldReduceMotion;
  const canFloatChips =
    effects.heroFloatingCards && !shouldReduceMotion && !isMobile && isInView;

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!canMouseReact || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const normX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const normY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    pointerX.set(normX * heroCfg.meshPointerStrengthPx);
    pointerY.set(normY * heroCfg.meshPointerStrengthPx);
  };

  const handleHeroPointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  // Multi-layer scroll parallax (compositor transform only)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const photoPrimaryY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, canParallax ? (isMobile ? 20 : heroCfg.primaryPhotoParallaxPx) : 0]
  );
  const photoSecondaryY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, canParallax ? (isMobile ? -14 : heroCfg.secondaryPhotoParallaxPx) : 0]
  );
  const photoTertiaryY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, canParallax ? heroCfg.tertiaryPhotoParallaxPx : 0]
  );
  const phoneY = useTransform(
    scrollYProgress,
    [0, 1],
    [0, canParallax ? (isMobile ? -10 : heroCfg.phoneParallaxPx) : 0]
  );

  // Word-by-word headline tokens (safe fallback when JS or reduced motion)
  const headlineWords = useMemo(
    () => heroCopy.headline.trim().split(/\s+/).filter(Boolean),
    [heroCopy.headline]
  );

  // Dashboard animated counters
  const animCalories = useAnimatedCounter(1540, { durationMs: 950 });
  const animRemaining = useAnimatedCounter(480, { durationMs: 850 });
  const animProteinPct = useAnimatedCounter(84, { durationMs: 900 });
  const animCarbsPct = useAnimatedCounter(78, { durationMs: 900 });
  const animFatPct = useAnimatedCounter(76, { durationMs: 900 });
  const macroPctDisplays = [animProteinPct, animCarbsPct, animFatPct];

  const calRadius = 42;
  const calCirc = 2 * Math.PI * calRadius;
  const animateWords = effects.heroWordReveal && !shouldReduceMotion;

  return (
    <section
      ref={heroRef}
      onPointerMove={handleHeroPointerMove}
      onPointerLeave={handleHeroPointerLeave}
      className="relative overflow-hidden pt-24 pb-16 sm:pt-28 sm:pb-24 lg:pt-32 lg:pb-28"
    >
      {/* Nền Gradient Mesh 3 màu macro (chỉ transform + opacity, tự dừng khi ra khỏi màn hình) */}
      <motion.div
        aria-hidden="true"
        style={
          canMouseReact
            ? { x: smoothPointerX, y: smoothPointerY }
            : undefined
        }
        className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform"
      >
        <motion.div
          animate={
            canMeshAnimate
              ? {
                  x: [0, 28, -18, 0],
                  y: [0, -22, 16, 0],
                  scale: [1, 1.07, 0.96, 1],
                }
              : undefined
          }
          transition={{
            duration: heroCfg.meshDriftDurationSec,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute -top-28 -left-24 w-[420px] sm:w-[540px] h-[420px] sm:h-[540px] rounded-full opacity-45 dark:opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(47,107,255,0.28) 0%, rgba(47,107,255,0.06) 50%, transparent 72%)',
          }}
        />
        <motion.div
          animate={
            canMeshAnimate && !isMobile
              ? {
                  x: [0, -26, 18, 0],
                  y: [0, 20, -14, 0],
                  scale: [1, 0.94, 1.06, 1],
                }
              : undefined
          }
          transition={{
            duration: heroCfg.meshDriftDurationSec + 4,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute top-12 right-[-10%] w-[360px] sm:w-[480px] h-[360px] sm:h-[480px] rounded-full opacity-45 dark:opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(255,164,0,0.24) 0%, rgba(255,164,0,0.05) 52%, transparent 74%)',
          }}
        />
        <motion.div
          animate={
            canMeshAnimate && !isMobile
              ? {
                  x: [0, 20, -24, 0],
                  y: [0, -18, 20, 0],
                }
              : undefined
          }
          transition={{
            duration: heroCfg.meshDriftDurationSec + 7,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="hidden sm:block absolute -bottom-24 left-[36%] w-[440px] h-[440px] rounded-full opacity-40 dark:opacity-28"
          style={{
            background:
              'radial-gradient(circle, rgba(25,179,122,0.22) 0%, rgba(25,179,122,0.04) 50%, transparent 72%)',
          }}
        />
      </motion.div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Cột trái: Kicker, Tiêu đề tách từng từ, Subheadline & Magnetic CTA */}
          <div className="lg:col-span-6 space-y-6">
            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: easings.expoOut }}
              className="text-xs sm:text-sm font-semibold tracking-wide text-[#2F6BFF] dark:text-blue-400"
            >
              {heroCopy.badgeText}
            </motion.p>

            <h1
              aria-label={heroCopy.headline}
              className="font-display text-[2.75rem] sm:text-[3.5rem] lg:text-[4.25rem] font-extrabold leading-[1.03] tracking-tight text-[#14213D] dark:text-white text-balance"
            >
              {animateWords ? (
                headlineWords.map((word, idx) => (
                  <span
                    key={`${word}-${idx}`}
                    aria-hidden="true"
                    className="inline-block overflow-hidden align-top mr-[0.24em] pb-[0.06em]"
                  >
                    <motion.span
                      initial={{ opacity: 0, y: 26 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: heroCfg.wordDurationSec,
                        delay: idx * heroCfg.wordStaggerSec,
                        ease: easings.expoOut,
                      }}
                      className="inline-block will-change-transform"
                    >
                      {word}
                    </motion.span>
                  </span>
                ))
              ) : (
                heroCopy.headline
              )}
            </h1>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12, ease: easings.expoOut }}
              className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl"
            >
              {heroCopy.subheadline}
            </motion.p>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18, ease: easings.expoOut }}
              className="flex flex-wrap items-center gap-3 pt-1"
            >
              <MagneticPrimaryCTA
                label={heroCopy.primaryCtaText}
                onClick={onStartFree}
                enabled={
                  effects.heroMagneticCta &&
                  hasFinePointer &&
                  !isMobile &&
                  !shouldReduceMotion
                }
              />

              <a
                href="#cach-hoat-dong"
                data-cursor="interactive"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 hover:bg-slate-50 dark:hover:bg-slate-800 px-5 py-3 text-sm sm:text-base font-semibold text-[#14213D] dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
              >
                {heroCopy.secondaryCtaText}
                <ChevronDown className="w-4 h-4 text-slate-500" />
              </a>
            </motion.div>

            {hasGuestProfile && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onContinueGuest}
                  className="text-xs sm:text-sm font-semibold text-[#2F6BFF] hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-sm"
                >
                  Tiếp tục hồ sơ dùng thử đã lưu trên thiết bị này →
                </button>
              </div>
            )}

            {/* 3 Chỉ số giá trị cốt lõi (unboxed metadata) */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.24, ease: easings.expoOut }}
              className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 max-w-lg"
            >
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white">
                  1.8 – 2.2g
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Đạm / kg cân nặng
                </div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white">
                  0.5 – 2.0x
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Co giãn khẩu phần
                </div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#14213D] dark:text-white">
                  4 bữa / ngày
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Đổi món linh hoạt
                </div>
              </div>
            </motion.div>
          </div>

          {/* Cột phải: Đa tầng ảnh món ăn parallax + Thẻ macro trôi + Điện thoại Dashboard */}
          <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end">
            <div className="relative w-full max-w-md lg:max-w-[460px] py-4 sm:py-6">
              {/* Lớp ảnh 3 (Desktop background layer - Parallax nhẹ) */}
              <motion.div
                aria-hidden="true"
                style={{ y: photoTertiaryY }}
                className="hidden lg:block absolute -left-8 -top-4 w-44 h-32 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-md z-0 will-change-transform"
              >
                {!salmonBroken ? (
                  <img
                    src={FOOD_IMG_SALMON}
                    alt=""
                    width={352}
                    height={256}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setSalmonBroken(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#FFA400]/20 to-[#FF4D3D]/20 flex items-center justify-center">
                    <Utensils className="w-6 h-6 text-[#FFA400]" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2.5 text-[11px] font-semibold text-white truncate">
                  Cá hồi gạo lứt
                </div>
              </motion.div>

              {/* Lớp ảnh 2 (Midground top-right - Parallax ngược chiều) */}
              <motion.div
                aria-hidden="true"
                style={{ y: photoSecondaryY }}
                className="hidden sm:block absolute -top-4 -right-3 w-52 h-36 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-10 will-change-transform"
              >
                {!spreadBroken ? (
                  <img
                    src={FOOD_IMG_SPREAD}
                    alt=""
                    width={416}
                    height={288}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setSpreadBroken(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-200 dark:bg-slate-800" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              </motion.div>

              {/* Lớp ảnh 1 (Foreground bottom-left - Parallax rõ nhất) */}
              <motion.div
                style={{ y: photoPrimaryY }}
                data-cursor="media"
                className="hidden sm:block absolute -left-4 lg:-left-10 bottom-6 w-56 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-30 will-change-transform"
              >
                <div className="relative h-36 w-full overflow-hidden">
                  {!dishBroken ? (
                    <img
                      src={FOOD_IMG_CHICKEN}
                      alt="Cơm gạo lứt ức gà áp chảo và bông cải xanh trong thực đơn Bếp Macro"
                      width={448}
                      height={288}
                      fetchPriority="high"
                      referrerPolicy="no-referrer"
                      onError={() => setDishBroken(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#2F6BFF]/15 to-[#19B37A]/15 flex items-center justify-center">
                      <Utensils className="w-8 h-8 text-[#2F6BFF]" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                    <div className="text-xs font-bold leading-snug">
                      Cơm gạo lứt ức gà (mẫu)
                    </div>
                    <div className="text-[11px] text-slate-200 tabular-nums mt-0.5">
                      470 kcal · 46g Đạm · 48g Bột
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Các thẻ chỉ số nhỏ trôi quanh điện thoại (trang trí, ẩn với screen reader) */}
              {HERO_CALLOUT_CHIPS.map((chip) => (
                <motion.div
                  key={chip.id}
                  aria-hidden="true"
                  animate={canFloatChips ? { y: chip.floatY } : undefined}
                  transition={
                    canFloatChips
                      ? {
                          duration: chip.duration,
                          delay: chip.delay,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }
                      : undefined
                  }
                  className={`${chip.positionClass} absolute z-30 flex-col rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/90 dark:border-slate-700/90 shadow-lg px-3.5 py-2 will-change-transform`}
                >
                  <span
                    className="font-display text-lg font-extrabold tabular-nums leading-none"
                    style={{ color: chip.accent }}
                  >
                    {chip.label}
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {chip.sub}
                  </span>
                </motion.div>
              ))}

              {/* Khung điện thoại trung tâm: Vòng tròn Calo & Macro chạy từ 0 -> đích */}
              <motion.div
                style={{ y: phoneY }}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.55,
                  delay: 0.06,
                  ease: easings.expoOut,
                }}
                className="relative z-20 mx-auto w-full max-w-[360px] rounded-[2rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-4 will-change-transform"
                aria-label="Mô phỏng giao diện màn hình Hôm nay của Bếp Macro"
              >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Hôm nay · Dữ liệu mẫu minh họa
                    </div>
                    <div className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white leading-none mt-0.5">
                      Nhật ký Macro
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#FF4D3D] tabular-nums">
                    Chuỗi 5 ngày
                  </span>
                </div>

                {/* Vòng tròn Calo chính */}
                <div className="flex items-center gap-4 rounded-2xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3.5">
                  <div
                    className="relative w-24 h-24 shrink-0 flex items-center justify-center"
                    role="img"
                    aria-label="Đã nạp 1.540 trên 2.020 kcal mục tiêu hôm nay"
                  >
                    <svg
                      viewBox="0 0 100 100"
                      className="w-full h-full -rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="50"
                        cy="50"
                        r={calRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        className="text-slate-200 dark:text-slate-700"
                      />
                      <motion.circle
                        cx="50"
                        cy="50"
                        r={calRadius}
                        fill="none"
                        stroke="#FF4D3D"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={calCirc}
                        initial={
                          shouldReduceMotion
                            ? { strokeDashoffset: calCirc * 0.24 }
                            : { strokeDashoffset: calCirc }
                        }
                        animate={{ strokeDashoffset: calCirc * 0.24 }}
                        transition={{
                          duration: heroCfg.ringDurationSec,
                          ease: easings.expoOut,
                        }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-display text-2xl font-extrabold tabular-nums text-[#14213D] dark:text-white leading-none">
                        {animCalories.toLocaleString('vi-VN')}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        / 2.020 kcal
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        Còn lại
                      </span>
                      <span className="font-display text-lg font-bold tabular-nums text-[#14213D] dark:text-white">
                        {animRemaining} kcal
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Nước uống:{' '}
                      <strong className="text-[#2F6BFF] tabular-nums">
                        1.750 / 2.400 ml
                      </strong>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Tập luyện:{' '}
                      <strong className="text-[#19B37A] tabular-nums">
                        -260 kcal
                      </strong>
                    </div>
                  </div>
                </div>

                {/* 3 Vòng tròn Macro chạy từ 0 -> mục tiêu */}
                <div className="grid grid-cols-3 gap-2">
                  {SAMPLE_MACROS.map((m, idx) => {
                    const r = 22;
                    const c = 2 * Math.PI * r;
                    const targetOffset = c * (1 - m.pct);
                    return (
                      <div
                        key={m.label}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-center"
                      >
                        <div
                          className="relative w-12 h-12 mx-auto flex items-center justify-center"
                          role="img"
                          aria-label={`${m.label}: ${m.current} trên ${m.target} gam (${Math.round(
                            m.pct * 100
                          )}%)`}
                        >
                          <svg
                            viewBox="0 0 56 56"
                            className="w-full h-full -rotate-90"
                            aria-hidden="true"
                          >
                            <circle
                              cx="28"
                              cy="28"
                              r={r}
                              fill="none"
                              stroke={m.track}
                              strokeWidth="5"
                            />
                            <motion.circle
                              cx="28"
                              cy="28"
                              r={r}
                              fill="none"
                              stroke={m.color}
                              strokeWidth="5"
                              strokeLinecap="round"
                              strokeDasharray={c}
                              initial={
                                shouldReduceMotion
                                  ? { strokeDashoffset: targetOffset }
                                  : { strokeDashoffset: c }
                              }
                              animate={{ strokeDashoffset: targetOffset }}
                              transition={{
                                duration: heroCfg.ringDurationSec,
                                delay: 0.14 + idx * 0.1,
                                ease: easings.expoOut,
                              }}
                            />
                          </svg>
                          <span className="absolute font-display text-xs font-bold tabular-nums text-[#14213D] dark:text-white">
                            {macroPctDisplays[idx]}%
                          </span>
                        </div>
                        <div
                          className="mt-1 text-[11px] font-bold"
                          style={{ color: m.color }}
                        >
                          {m.label}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {m.current}/{m.target}g
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Món Việt đã ghi mẫu */}
                <div className="space-y-2 pt-1">
                  {[
                    { meal: 'Sáng', dish: 'Phở gà ta ức xé', cal: 410 },
                    {
                      meal: 'Trưa',
                      dish: 'Cơm gạo lứt ức gà áp chảo',
                      cal: 470,
                    },
                  ].map((item) => (
                    <div
                      key={item.dish}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F5F9] dark:bg-slate-800/70 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-[#19B37A] shrink-0" />
                        <div className="truncate">
                          <span className="font-semibold text-[#14213D] dark:text-white">
                            {item.dish}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                            · {item.meal}
                          </span>
                        </div>
                      </div>
                      <span className="font-display text-sm font-bold tabular-nums text-[#14213D] dark:text-white shrink-0">
                        {item.cal} kcal
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
