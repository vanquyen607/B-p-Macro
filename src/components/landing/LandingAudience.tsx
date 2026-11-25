import React, { useRef } from 'react';
import { Flame, Leaf, TrendingUp } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import {
  LANDING_MOTION_CONFIG,
  useAnimatedCounter,
  useLandingCapabilities,
} from './motionConfig';

const AUDIENCES = [
  {
    icon: TrendingUp,
    color: '#2F6BFF',
    group: 'Người tăng cơ',
    problem:
      'Ăn nhiều cơm nhưng vẫn thiếu đạm, khó kiểm soát phần dư calo để tăng nạc mà không tích mỡ thừa.',
    solution:
      'Bếp Macro đặt mục tiêu đạm 1.8 – 2.2g/kg, cộng thêm khoảng 10% calo so với TDEE và gợi ý thực đơn giàu đạm dễ nấu.',
  },
  {
    icon: Flame,
    color: '#FF4D3D',
    group: 'Người giảm mỡ',
    problem:
      'Nhịn ăn quá mức dễ mệt mỏi, mất sức tập luyện và dễ bỏ cuộc khi phải tính calo từng món thủ công.',
    solution:
      'Tạo mức thâm hụt khoảng 20% đi kèm ngưỡng calo tối thiểu an toàn (1500 nam / 1200 nữ), tự co giãn khẩu phần món Việt vừa no.',
  },
  {
    icon: Leaf,
    color: '#19B37A',
    group: 'Người ăn kiêng & ăn chay',
    problem:
      'Khó lọc món phù hợp khi ăn chay, thuần chay, ít tinh bột hoặc dị ứng hải sản, sữa, đậu phộng, gluten.',
    solution:
      'Bộ lọc chế độ ăn tự động loại món không hợp ngay khi tạo thực đơn ngày, tuần và hiển thị cảnh báo dị ứng rõ ràng.',
  },
];

const SYSTEM_METRICS = [
  { label: 'Món Việt chuẩn hóa', value: 68, suffix: '+', color: '#2F6BFF' },
  { label: 'Bữa ăn co giãn / ngày', value: 4, suffix: ' bữa', color: '#FFA400' },
  { label: 'Vòng đo theo dõi tiến độ', value: 6, suffix: ' vòng', color: '#19B37A' },
  { label: 'Ngưỡng tối thiểu an toàn', value: 1500, suffix: ' kcal', color: '#FF4D3D' },
];

const MACRO_BENCHMARKS = [
  {
    name: 'Đạm · Bảo toàn & tăng cơ',
    pct: 0.32,
    range: '30 – 35% tổng calo',
    color: '#2F6BFF',
  },
  {
    name: 'Tinh bột · Năng lượng tập luyện',
    pct: 0.44,
    range: '40 – 50% tổng calo',
    color: '#FFA400',
  },
  {
    name: 'Chất béo · Cân bằng nội tiết',
    pct: 0.24,
    range: '20 – 28% tổng calo',
    color: '#19B37A',
  },
];

const MetricCounterCard: React.FC<{
  label: string;
  value: number;
  suffix: string;
  color: string;
  inView: boolean;
  animateEnabled: boolean;
}> = ({ label, value, suffix, color, inView, animateEnabled }) => {
  const animated = useAnimatedCounter(value, {
    durationMs: 900,
    startFromZero: animateEnabled,
    enabled: animateEnabled && inView,
  });

  const displayVal = animateEnabled && !inView ? 0 : animated;

  return (
    <div className="rounded-2xl bg-[#F3F5F9] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
      <div
        className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums leading-none"
        style={{ color }}
      >
        {displayVal.toLocaleString('vi-VN')}
        <span className="text-xl sm:text-2xl">{suffix}</span>
      </div>
      <div className="mt-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
        {label}
      </div>
    </div>
  );
};

export const LandingAudience: React.FC = () => {
  const { shouldReduceMotion } = useLandingCapabilities();
  const metricsRef = useRef<HTMLDivElement | null>(null);
  const metricsInView = useInView(metricsRef, { once: true, amount: 0.25 });
  const animateNumbers =
    LANDING_MOTION_CONFIG.effects.audienceCounters && !shouldReduceMotion;

  return (
    <section className="py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-semibold text-[#2F6BFF] dark:text-blue-400">
            Dành cho ai
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
            Thiết kế riêng cho thói quen ăn uống và tập luyện của bạn
          </h2>
        </div>

        {/* Số liệu đếm tăng khi vào khung nhìn & Thanh macro chạy mượt */}
        <div
          ref={metricsRef}
          className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6 shadow-sm"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {SYSTEM_METRICS.map((m) => (
              <MetricCounterCard
                key={m.label}
                label={m.label}
                value={m.value}
                suffix={m.suffix}
                color={m.color}
                inView={metricsInView}
                animateEnabled={animateNumbers}
              />
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-5">
            {MACRO_BENCHMARKS.map((bar, idx) => (
              <div
                key={bar.name}
                className="space-y-2"
                role="progressbar"
                aria-label={`${bar.name}: ${bar.range}`}
                aria-valuenow={Math.round(bar.pct * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#14213D] dark:text-slate-100">
                    {bar.name}
                  </span>
                  <span className="font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {bar.range}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    initial={
                      !animateNumbers ? { scaleX: bar.pct } : { scaleX: 0 }
                    }
                    animate={
                      metricsInView || !animateNumbers
                        ? { scaleX: bar.pct }
                        : { scaleX: 0 }
                    }
                    transition={
                      animateNumbers
                        ? {
                            duration: 0.75,
                            delay: idx * 0.08,
                            ease: LANDING_MOTION_CONFIG.easings.expoOut,
                          }
                        : { duration: 0 }
                    }
                    className="h-full w-full origin-left rounded-full will-change-transform"
                    style={{ backgroundColor: bar.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {AUDIENCES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.group}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.4,
                  delay: idx * 0.08,
                  ease: LANDING_MOTION_CONFIG.easings.expoOut,
                }}
                data-cursor="interactive"
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-sm"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${item.color}18`,
                        color: item.color,
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                      {item.group}
                    </h3>
                  </div>

                  <div className="space-y-3 text-sm leading-relaxed">
                    <div>
                      <span className="font-semibold text-[#14213D] dark:text-slate-100">
                        Vấn đề thường gặp:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {item.problem}
                      </span>
                    </div>
                    <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800">
                      <span className="font-semibold text-[#14213D] dark:text-slate-100">
                        Bếp Macro hỗ trợ:{' '}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {item.solution}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
