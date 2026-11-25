import React from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

export const ScrollProgress: React.FC = () => {
  const { shouldReduceMotion } = useLandingCapabilities();
  const enabled = LANDING_MOTION_CONFIG.effects.scrollProgress && !shouldReduceMotion;
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  if (!enabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="h-[2.5px] w-full bg-slate-200/40 dark:bg-slate-800/60 overflow-hidden"
    >
      <motion.div
        style={{ scaleX }}
        className="h-full w-full origin-left bg-gradient-to-r from-[#2F6BFF] via-[#FFA400] via-60% to-[#19B37A] will-change-transform"
      />
    </div>
  );
};
