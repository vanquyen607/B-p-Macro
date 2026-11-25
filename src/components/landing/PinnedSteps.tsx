import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

interface StepItem {
  num: string;
  key: 'profile' | 'targets' | 'menu' | 'journal';
  title: string;
  subtitle: string;
  desc: string;
  highlight: string;
  accent: string;
}

const STORY_STEPS: StepItem[] = [
  {
    num: '01',
    key: 'profile',
    title: 'Nhập chỉ số cơ thể',
    subtitle: 'Thiết lập trong 45 giây',
    desc: 'Chọn giới tính, tuổi, chiều cao, cân nặng, mức vận động hàng tuần cùng chế độ ăn chay hoặc danh sách nguyên liệu dị ứng cần tránh.',
    highlight: 'Hỗ trợ lọc dị ứng hải sản, sữa, đậu phộng, gluten',
    accent: '#2F6BFF',
  },
  {
    num: '02',
    key: 'targets',
    title: 'Ra mục tiêu khoa học',
    subtitle: 'Mifflin-St Jeor & sàn an toàn',
    desc: 'Tính BMR, TDEE và phân bổ ngay đạm (1.8 – 2.2g/kg), tinh bột, chất béo theo mục tiêu tăng cơ, giữ dáng hay giảm mỡ an toàn.',
    highlight: 'Luôn giữ ngưỡng tối thiểu 1.500 kcal nam / 1.200 kcal nữ',
    accent: '#FFA400',
  },
  {
    num: '03',
    key: 'menu',
    title: 'Thực đơn món Việt 4 bữa',
    subtitle: 'Co giãn 0.5x – 2.0x khẩu phần',
    desc: 'Tạo thực đơn ngày hoặc cả tuần 7 ngày từ hơn 65 món Việt quen thuộc, khóa món thích, gộp danh sách đi chợ và xuất PDF A4.',
    highlight: 'Đổi từng món không trùng vị, khớp macro theo bát/đĩa',
    accent: '#19B37A',
  },
  {
    num: '04',
    key: 'journal',
    title: 'Nhật ký, AI & tiến độ',
    subtitle: 'Theo dõi trọn vẹn mỗi ngày',
    desc: 'Ghi nhanh món đã ăn, chụp ảnh đĩa ăn bằng AI hoặc quét mã vạch, ghi buổi tập MET, cân nặng, nước uống và ảnh tiến độ 6 vòng đo.',
    highlight: 'Tự động cộng calo & tinh bột vào ngày có lịch tập nặng',
    accent: '#FF4D3D',
  },
];

const PhoneStepPreview: React.FC<{
  stepIndex: number;
  shouldReduceMotion: boolean;
}> = ({ stepIndex, shouldReduceMotion }) => {
  const step = STORY_STEPS[stepIndex] || STORY_STEPS[0];

  return (
    <div
      className="relative mx-auto w-full max-w-[360px] rounded-[2rem] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 overflow-hidden"
      aria-live="polite"
      aria-label={`Xem trước bước ${step.num}: ${step.title}`}
    >
      {/* Thanh trạng thái bước */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
        <div>
          <span
            className="text-[11px] font-bold tracking-wide"
            style={{ color: step.accent }}
          >
            Bước {step.num} / 04 · {step.subtitle}
          </span>
          <div className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white leading-tight mt-0.5">
            {step.title}
          </div>
        </div>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {STORY_STEPS.map((s, idx) => (
            <span
              key={s.num}
              className="h-1.5 w-4 rounded-full origin-center transition-transform duration-300"
              style={{
                transform: idx === stepIndex ? 'scaleX(1)' : 'scaleX(0.4)',
                opacity: idx === stepIndex ? 1 : 0.35,
                backgroundColor:
                  idx === stepIndex ? s.accent : 'rgb(148,163,184)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Nội dung màn hình chuyển đổi theo bước */}
      <div className="min-h-[300px] relative">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step.key}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -12 }}
            transition={{
              duration: 0.28,
              ease: LANDING_MOTION_CONFIG.easings.expoOut,
            }}
            className="space-y-3 will-change-transform"
          >
            {step.key === 'profile' && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Chiều cao', val: '172 cm' },
                    { label: 'Cân nặng', val: '68 kg' },
                    { label: 'Tuổi', val: '26' },
                  ].map((field) => (
                    <div
                      key={field.label}
                      className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3 text-center"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {field.label}
                      </div>
                      <div className="font-display text-xl font-extrabold tabular-nums text-[#14213D] dark:text-white mt-0.5">
                        {field.val}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Mức vận động
                    </span>
                    <span className="font-semibold text-[#2F6BFF]">
                      Vừa (3–5 buổi/tuần)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Chế độ ưu tiên
                    </span>
                    <span className="font-semibold text-[#14213D] dark:text-white">
                      Giàu đạm · Món Việt
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Tránh dị ứng
                    </span>
                    <span className="font-semibold text-[#FF4D3D]">
                      Hải sản, Đậu phộng
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-[#2F6BFF]/10 px-3.5 py-2.5 text-xs font-medium text-[#2F6BFF] dark:text-blue-300">
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  <span>Tự động áp dụng lọc nguyên liệu an toàn</span>
                </div>
              </>
            )}

            {step.key === 'targets' && (
              <>
                <div className="rounded-2xl bg-[#14213D] text-white p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-300">
                      Mục tiêu giảm mỡ giữ cơ
                    </span>
                    <span className="text-xs font-semibold text-[#FFA400] tabular-nums">
                      TDEE 2.520 kcal
                    </span>
                  </div>
                  <div className="font-display text-4xl font-extrabold tabular-nums">
                    2.020{' '}
                    <span className="text-base font-medium text-slate-300">
                      kcal / ngày
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex">
                    <div className="h-full bg-[#2F6BFF]" style={{ width: '30%' }} />
                    <div className="h-full bg-[#FFA400]" style={{ width: '44%' }} />
                    <div className="h-full bg-[#19B37A]" style={{ width: '26%' }} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: 'Đạm', val: '140g', color: '#2F6BFF' },
                    { name: 'Tinh bột', val: '210g', color: '#FFA400' },
                    { name: 'Chất béo', val: '58g', color: '#19B37A' },
                  ].map((m) => (
                    <div
                      key={m.name}
                      className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3 text-center"
                    >
                      <div className="text-[11px] font-bold" style={{ color: m.color }}>
                        {m.name}
                      </div>
                      <div className="font-display text-2xl font-extrabold tabular-nums text-[#14213D] dark:text-white mt-0.5">
                        {m.val}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 px-1">
                  Đạm đặt ở 2.0g/kg cân nặng để bảo toàn khối cơ khi thâm hụt.
                </div>
              </>
            )}

            {step.key === 'menu' && (
              <>
                <div className="space-y-2">
                  {[
                    {
                      meal: 'Sáng',
                      dish: 'Phở gà ta ức xé thanh đạm',
                      scale: '1.0 tô',
                      kcal: 410,
                    },
                    {
                      meal: 'Trưa',
                      dish: 'Cơm gạo lứt ức gà áp chảo',
                      scale: '1.2 phần',
                      kcal: 564,
                    },
                    {
                      meal: 'Phụ',
                      dish: 'Sữa chua Hy Lạp yến mạch',
                      scale: '1.0 hũ',
                      kcal: 240,
                    },
                    {
                      meal: 'Tối',
                      dish: 'Cá hồi áp chảo & khoai lang',
                      scale: '1.0 phần',
                      kcal: 520,
                    },
                  ].map((row) => (
                    <div
                      key={row.dish}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#14213D] dark:text-white truncate">
                          {row.dish}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {row.meal} · {row.scale}
                        </div>
                      </div>
                      <span className="font-display text-base font-bold tabular-nums text-[#19B37A] shrink-0">
                        {row.kcal}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#19B37A]/12 px-3.5 py-2 text-xs font-semibold text-[#147a54] dark:text-[#4EE0A8]">
                  <span className="inline-flex items-center gap-1.5">
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    Đã gộp 14 nguyên liệu đi chợ
                  </span>
                  <span>PDF A4</span>
                </div>
              </>
            )}

            {step.key === 'journal' && (
              <>
                <div className="rounded-2xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#14213D] dark:text-white">
                      <Sparkles className="w-3.5 h-3.5 text-[#FFA400]" />
                      Chụp ảnh AI &amp; Quét mã vạch
                    </span>
                    <span className="font-bold text-[#19B37A]">Khớp 94%</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#14213D] dark:text-white">
                      <Activity className="w-3.5 h-3.5 text-[#2F6BFF]" />
                      Tập Gym Push 50 phút (MET)
                    </span>
                    <span className="font-bold text-[#FF4D3D] tabular-nums">
                      +280 kcal
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#14213D] dark:text-white">
                      <BarChart3 className="w-3.5 h-3.5 text-[#19B37A]" />
                      Tiến độ 4 tuần gần nhất
                    </span>
                    <span className="font-display text-base font-extrabold text-[#19B37A] tabular-nums">
                      -1.8 kg · Eo -3 cm
                    </span>
                  </div>
                  <div className="flex items-end gap-1.5 h-10 pt-1" aria-hidden="true">
                    {[62, 54, 70, 48, 76, 65, 84].map((h, i) => (
                      <span
                        key={i}
                        className="flex-1 rounded-t-sm"
                        style={{
                          height: `${h}%`,
                          backgroundColor:
                            i === 6 ? '#FF4D3D' : 'rgba(47,107,255,0.28)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
                  <CheckCircle2 className="w-4 h-4 text-[#19B37A] shrink-0" />
                  <span>Đồng bộ an toàn lên tài khoản &amp; ảnh tiến độ riêng tư</span>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export const PinnedSteps: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const pinTargetRef = useRef<HTMLDivElement | null>(null);
  const stepsColRef = useRef<HTMLDivElement | null>(null);

  const [activeStep, setActiveStep] = useState<number>(0);
  const { shouldReduceMotion, isDesktop } = useLandingCapabilities();
  const shouldPinDesktop =
    isDesktop &&
    !shouldReduceMotion &&
    LANDING_MOTION_CONFIG.effects.pinnedSteps;

  // GSAP + ScrollTrigger (lazy loaded để giữ LCP nhanh và dọn sạch khi unmount)
  useEffect(() => {
    if (!shouldPinDesktop) return;
    if (!gridRef.current || !pinTargetRef.current || !stepsColRef.current) return;

    let cancelled = false;
    let ctxRevert: (() => void) | undefined;

    void (async () => {
      try {
        const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
          import('gsap'),
          import('gsap/ScrollTrigger'),
        ]);
        if (cancelled) return;
        if (!gridRef.current || !pinTargetRef.current || !stepsColRef.current) return;

        gsap.registerPlugin(ScrollTrigger);

        const ctx = gsap.context(() => {
          ScrollTrigger.create({
            trigger: gridRef.current,
            start: 'top 110px',
            endTrigger: stepsColRef.current,
            end: 'bottom 540px',
            pin: pinTargetRef.current,
            pinSpacing: false,
            anticipatePin: 1,
          });

          const stepCards = gsap.utils.toArray<HTMLElement>(
            '[data-pinned-step-card]'
          );
          stepCards.forEach((el, idx) => {
            ScrollTrigger.create({
              trigger: el,
              start: 'top 56%',
              end: 'bottom 44%',
              onEnter: () => setActiveStep(idx),
              onEnterBack: () => setActiveStep(idx),
            });
          });
        }, sectionRef);

        ctxRevert = () => ctx.revert();
        ScrollTrigger.refresh();
      } catch {
        // Fallback an toàn: nội dung các bước vẫn hiển thị & bấm chuyển bình thường
      }
    })();

    return () => {
      cancelled = true;
      ctxRevert?.();
    };
  }, [shouldPinDesktop]);

  const handleSelectStep = (idx: number) => {
    setActiveStep(idx);
    if (shouldPinDesktop && stepsColRef.current) {
      const target = stepsColRef.current.querySelector<HTMLElement>(
        `[data-pinned-step-index="${idx}"]`
      );
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <section
      ref={sectionRef}
      id="cach-hoat-dong"
      className="py-16 sm:py-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12 lg:mb-16">
          <p className="text-xs sm:text-sm font-semibold text-[#2F6BFF] dark:text-blue-400">
            Cách hoạt động
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
            Bốn bước từ chỉ số cơ thể đến mâm cơm hằng ngày
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Cuộn xuống để xem màn hình điện thoại tự động chuyển theo từng giai đoạn thiết lập, gợi ý món Việt và theo dõi tập luyện.
          </p>
        </div>

        {/* Mobile / Tablet Quick Step Switcher */}
        <div className="lg:hidden mb-6 grid grid-cols-4 gap-2" role="tablist" aria-label="Chọn bước xem trước">
          {STORY_STEPS.map((step, idx) => {
            const isSelected = activeStep === idx;
            return (
              <button
                key={step.num}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveStep(idx)}
                className={`min-h-[44px] rounded-xl px-2 py-2 text-xs font-bold transition-colors ${
                  isSelected
                    ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Bước {step.num}
              </button>
            );
          })}
        </div>

        <div
          ref={gridRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
        >
          {/* Cột Mockup Điện Thoại được ghim trên Desktop */}
          <div className="lg:col-span-5 lg:order-2">
            <div ref={pinTargetRef} className="will-change-transform">
              <PhoneStepPreview
                stepIndex={activeStep}
                shouldReduceMotion={shouldReduceMotion}
              />
            </div>
          </div>

          {/* Cột Nội dung Kể chuyện hiện dần theo bước */}
          <div
            ref={stepsColRef}
            className="lg:col-span-7 lg:order-1 space-y-5 lg:space-y-24 lg:pb-12"
          >
            {STORY_STEPS.map((step, index) => {
              const isActive = activeStep === index;
              return (
                <motion.article
                  key={step.num}
                  data-pinned-step-card=""
                  data-pinned-step-index={index}
                  initial={shouldReduceMotion ? false : { opacity: 0.45, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: false, amount: 0.3 }}
                  transition={{
                    duration: 0.4,
                    ease: LANDING_MOTION_CONFIG.easings.expoOut,
                  }}
                  className={`rounded-2xl border p-6 sm:p-8 transition-colors duration-300 ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 shadow-lg'
                      : 'bg-white/70 dark:bg-slate-900/55 border-slate-200/80 dark:border-slate-800/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectStep(index)}
                    className="w-full text-left space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-xl"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <span
                          className="inline-flex items-center justify-center w-11 h-11 rounded-xl font-display text-2xl font-extrabold text-white tabular-nums shrink-0"
                          style={{ backgroundColor: step.accent }}
                        >
                          {step.num}
                        </span>
                        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Bước {index + 1} / {STORY_STEPS.length} · {step.subtitle}
                        </div>
                      </div>
                    </div>

                    <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#14213D] dark:text-white">
                      {step.title}
                    </h3>

                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      {step.desc}
                    </p>

                    <div
                      className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold"
                      style={{ color: step.accent }}
                    >
                      {step.highlight}
                    </div>
                  </button>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
