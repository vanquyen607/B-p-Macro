import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import {
  LANDING_MOTION_CONFIG,
  useInViewport,
  useLandingCapabilities,
} from './motionConfig';

interface LandingCTAProps {
  onStartFree: () => void;
  onOpenLogin: () => void;
}

const PARTICLE_COLORS = ['#2F6BFF', '#FFA400', '#19B37A'];

export const LandingCTA: React.FC<LandingCTAProps> = ({
  onStartFree,
  onOpenLogin,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { shouldReduceMotion, hasFinePointer, isMobile } =
    useLandingCapabilities();
  const isInView = useInViewport(sectionRef, '140px');
  const { cta: ctaCfg, effects, easings, hero: heroCfg } =
    LANDING_MOTION_CONFIG;

  const showParticles = effects.ctaParticles && !shouldReduceMotion;
  const animateParticles = showParticles && isInView;
  const particleCount = isMobile
    ? ctaCfg.mobileParticleCount
    : ctaCfg.desktopParticleCount;

  const particles = useMemo(
    () =>
      Array.from({ length: particleCount }, (_, i) => {
        const leftPct = (i * 17 + 7) % 94;
        const topPct = (i * 23 + 11) % 86;
        const sizePx = 5 + (i % 4) * 2;
        const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length];
        const dx = ((i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 8));
        const dy = ((i % 3 === 0 ? -1 : 1) * (14 + (i % 4) * 6));
        const duration =
          ctaCfg.minFloatDurationSec +
          (i %
            Math.max(
              1,
              ctaCfg.maxFloatDurationSec - ctaCfg.minFloatDurationSec
            ));
        return {
          id: i,
          leftPct,
          topPct,
          sizePx,
          color,
          dx,
          dy,
          duration,
        };
      }),
    [particleCount, ctaCfg.minFloatDurationSec, ctaCfg.maxFloatDurationSec]
  );

  // Magnetic primary button
  const magneticEnabled =
    effects.heroMagneticCta &&
    hasFinePointer &&
    !isMobile &&
    !shouldReduceMotion;
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.6 });
  const springY = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.6 });
  const [hovered, setHovered] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!magneticEnabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    rawX.set(
      Math.max(
        -heroCfg.magneticMaxPx,
        Math.min(heroCfg.magneticMaxPx, dx * heroCfg.magneticStrength)
      )
    );
    rawY.set(
      Math.max(
        -heroCfg.magneticMaxPx,
        Math.min(heroCfg.magneticMaxPx, dy * heroCfg.magneticStrength)
      )
    );
  };

  const resetPointer = () => {
    rawX.set(0);
    rawY.set(0);
    setHovered(false);
  };

  return (
    <section
      ref={sectionRef}
      className="py-16 sm:py-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#14213D] dark:bg-slate-900 border border-[#14213D] dark:border-slate-800 px-6 py-12 sm:px-12 sm:py-16 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          {/* Các hạt macro nhỏ 3 màu trôi chậm (tắt khi reduced motion, giảm trên mobile, tạm dừng khi ra khỏi màn hình) */}
          {showParticles && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              {particles.map((p) => (
                <motion.span
                  key={p.id}
                  style={{
                    left: `${p.leftPct}%`,
                    top: `${p.topPct}%`,
                    width: `${p.sizePx}px`,
                    height: `${p.sizePx}px`,
                    backgroundColor: p.color,
                  }}
                  animate={
                    animateParticles
                      ? {
                          x: [0, p.dx, 0],
                          y: [0, p.dy, 0],
                          opacity: [0.25, 0.72, 0.25],
                        }
                      : undefined
                  }
                  transition={{
                    duration: p.duration,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="absolute rounded-full will-change-transform"
                />
              ))}
            </div>
          )}

          <div className="relative z-10 max-w-2xl space-y-3">
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white text-balance">
              Sẵn sàng biết chính xác hôm nay mình cần ăn bao nhiêu?
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Thiết lập hồ sơ trong dưới một phút, nhận ngay thực đơn món Việt theo khẩu phần và dùng thử miễn phí không cần thẻ hay đăng ký trước.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              ref={btnRef}
              type="button"
              onClick={onStartFree}
              onPointerMove={handlePointerMove}
              onPointerEnter={() => setHovered(true)}
              onPointerLeave={resetPointer}
              onBlur={resetPointer}
              style={magneticEnabled ? { x: springX, y: springY } : undefined}
              whileTap={!shouldReduceMotion ? { scale: 0.98 } : undefined}
              data-cursor="cta"
              className="group relative overflow-hidden min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] hover:bg-[#e84233] px-7 py-3.5 text-base font-bold text-white shadow-xl shadow-[#FF4D3D]/25 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white will-change-transform"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-500 ease-out ${
                  hovered
                    ? 'translate-x-[260%] opacity-100'
                    : '-translate-x-[140%] opacity-0'
                }`}
              />
              <span className="relative z-10">Bắt đầu miễn phí</span>
              <ArrowRight className="relative z-10 w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </motion.button>

            <button
              type="button"
              onClick={onOpenLogin}
              data-cursor="interactive"
              className="min-h-[52px] inline-flex items-center justify-center rounded-xl border border-white/25 hover:bg-white/10 px-5 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Đăng nhập
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
