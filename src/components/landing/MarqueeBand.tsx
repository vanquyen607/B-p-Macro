import React, { useRef } from 'react';
import { motion } from 'motion/react';
import {
  LANDING_MOTION_CONFIG,
  useInViewport,
  useLandingCapabilities,
} from './motionConfig';

const MARQUEE_TOKENS = [
  { text: 'Đạm', color: '#2F6BFF' },
  { text: 'Tinh bột', color: '#FFA400' },
  { text: 'Chất béo', color: '#19B37A' },
  { text: 'Món Việt', color: '#FF4D3D' },
  { text: 'Theo dõi mỗi ngày', color: '' },
];

interface MarqueeBandProps {
  reverse?: boolean;
}

export const MarqueeBand: React.FC<MarqueeBandProps> = ({ reverse = false }) => {
  const bandRef = useRef<HTMLDivElement | null>(null);
  const { shouldReduceMotion } = useLandingCapabilities();
  const isInView = useInViewport(bandRef, '120px');

  const animateTrack =
    LANDING_MOTION_CONFIG.effects.marqueeBand && !shouldReduceMotion && isInView;
  const duration = LANDING_MOTION_CONFIG.gallery.marqueeDurationSec;

  const renderGroup = (groupKey: string) => (
    <div
      key={groupKey}
      className="flex items-center gap-6 sm:gap-10 shrink-0 pr-6 sm:pr-10"
    >
      {MARQUEE_TOKENS.map((item, idx) => (
        <React.Fragment key={`${groupKey}-${idx}`}>
          <span
            className="font-display text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight whitespace-nowrap text-[#14213D] dark:text-slate-100"
            style={item.color ? { color: item.color } : undefined}
          >
            {item.text}
          </span>
          <span
            aria-hidden="true"
            className="font-display text-xl sm:text-2xl font-bold text-slate-400 dark:text-slate-600 select-none"
          >
            ·
          </span>
        </React.Fragment>
      ))}
    </div>
  );

  if (shouldReduceMotion || !LANDING_MOTION_CONFIG.effects.marqueeBand) {
    return (
      <div
        ref={bandRef}
        className="border-y border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-slate-900/60 py-4 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {MARQUEE_TOKENS.map((item, idx) => (
            <React.Fragment key={item.text}>
              <span
                className="font-display text-lg sm:text-2xl font-extrabold tracking-tight"
                style={item.color ? { color: item.color } : undefined}
              >
                {item.text}
              </span>
              {idx < MARQUEE_TOKENS.length - 1 && (
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={bandRef}
      aria-label="Đạm, Tinh bột, Chất béo, Món Việt, Theo dõi mỗi ngày"
      className="relative border-y border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/70 py-4 sm:py-5 overflow-hidden select-none"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none flex w-max"
      >
        <motion.div
          animate={
            animateTrack
              ? {
                  x: reverse ? ['-50%', '0%'] : ['0%', '-50%'],
                }
              : undefined
          }
          transition={
            animateTrack
              ? {
                  duration,
                  repeat: Infinity,
                  ease: 'linear',
                }
              : undefined
          }
          className="flex shrink-0 will-change-transform"
        >
          {renderGroup('a')}
          {renderGroup('b')}
          {renderGroup('c')}
          {renderGroup('d')}
        </motion.div>
      </div>
    </div>
  );
};
