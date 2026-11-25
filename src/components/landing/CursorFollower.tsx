import React, { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

type CursorVariant = 'default' | 'interactive' | 'media';

/**
 * Vòng tròn con trỏ tùy biến trên máy tính (chỉ dùng thiết bị chuột).
 * KHÔNG ẩn con trỏ hệ thống, chỉ animate transform + opacity.
 */
export const CursorFollower: React.FC = () => {
  const { shouldReduceMotion, hasFinePointer, isMobile } =
    useLandingCapabilities();
  const enabled =
    LANDING_MOTION_CONFIG.effects.cursorFollower &&
    hasFinePointer &&
    !isMobile &&
    !shouldReduceMotion;

  const { cursor: cursorCfg } = LANDING_MOTION_CONFIG;

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);
  const x = useSpring(rawX, {
    stiffness: cursorCfg.springStiffness,
    damping: cursorCfg.springDamping,
    mass: 0.35,
  });
  const y = useSpring(rawY, {
    stiffness: cursorCfg.springStiffness,
    damping: cursorCfg.springDamping,
    mass: 0.35,
  });

  const [visible, setVisible] = useState(false);
  const [variant, setVariant] = useState<CursorVariant>('default');
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const half = cursorCfg.baseSizePx / 2;
      rawX.set(e.clientX - half);
      rawY.set(e.clientY - half);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      if (!target) {
        setVariant('default');
        return;
      }

      if (target.closest('[data-cursor="media"], article img')) {
        setVariant('media');
      } else if (
        target.closest(
          'button, a, [role="button"], [data-cursor="cta"], [data-cursor="interactive"], input, select'
        )
      ) {
        setVariant('interactive');
      } else {
        setVariant('default');
      }
    };

    const handleLeave = () => setVisible(false);
    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    window.addEventListener('pointerdown', handleDown, { passive: true });
    window.addEventListener('pointerup', handleUp, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [enabled, cursorCfg.baseSizePx, rawX, rawY]);

  if (!enabled) return null;

  const targetScale =
    variant === 'media'
      ? cursorCfg.hoverMediaScale
      : variant === 'interactive'
      ? cursorCfg.hoverButtonScale
      : 1;

  const finalScale = pressed ? targetScale * 0.86 : targetScale;

  const borderColor =
    variant === 'media'
      ? 'border-[#FFA400]/80 bg-[#FFA400]/10'
      : variant === 'interactive'
      ? 'border-[#2F6BFF]/85 bg-[#2F6BFF]/10'
      : 'border-[#14213D]/35 dark:border-white/40 bg-transparent';

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x,
        y,
        width: cursorCfg.baseSizePx,
        height: cursorCfg.baseSizePx,
      }}
      animate={{
        scale: finalScale,
        opacity: visible ? 1 : 0,
      }}
      transition={{
        scale: { duration: 0.16, ease: LANDING_MOTION_CONFIG.easings.expoOut },
        opacity: { duration: 0.18 },
      }}
      className={`pointer-events-none fixed top-0 left-0 z-[70] rounded-full border-[1.5px] transition-colors duration-150 will-change-transform ${borderColor}`}
    />
  );
};
