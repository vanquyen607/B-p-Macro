import { useEffect, useState, type RefObject } from 'react';
import { useReducedMotion } from 'motion/react';

/**
 * ============================================================================
 * CẤU HÌNH CHUYỂN ĐỘNG LANDING PAGE (TẬP TRUNG TẠI ĐÂY)
 * Bạn có thể bật/tắt từng hiệu ứng hoặc điều chỉnh tốc độ, easing, parallax.
 * ============================================================================
 */
export const LANDING_MOTION_CONFIG = {
  /** Bật / tắt từng hiệu ứng riêng biệt */
  effects: {
    // Bước 1
    smoothScroll: true,
    scrollProgress: true,
    heroWordReveal: true,
    heroGradientMesh: true,
    heroParallax: true,
    heroFloatingCards: true,
    heroMagneticCta: true,
    pinnedSteps: true,
    featureCards3DTilt: true,
    // Bước 2
    horizontalGallery: true,
    marqueeBand: true,
    sectionTransitions: true,
    calculatorAnimations: true,
    audienceCounters: true,
    faqAccordion: true,
    ctaParticles: true,
    cursorFollower: true,
    microinteractions: true,
  },

  /** Đường cong easing chuẩn cho toàn bộ landing */
  easings: {
    expoOut: [0.16, 1, 0.3, 1] as const,
    smoothOut: [0.22, 1, 0.36, 1] as const,
    gsapEase: 'power3.out',
  },

  /** Cấu hình cuộn mượt Lenis */
  lenis: {
    duration: 1.05,
    wheelMultiplier: 0.95,
    touchMultiplier: 1.0,
  },

  /** Thông số cho HeroScene */
  hero: {
    wordStaggerSec: 0.042,
    wordDurationSec: 0.55,
    meshDriftDurationSec: 18,
    meshPointerStrengthPx: 26,
    primaryPhotoParallaxPx: 48,
    secondaryPhotoParallaxPx: -34,
    tertiaryPhotoParallaxPx: 28,
    phoneParallaxPx: -22,
    ringDurationSec: 1.05,
    magneticStrength: 0.24,
    magneticMaxPx: 11,
  },

  /** Thông số cho PinnedSteps (Cuộn kể chuyện) */
  pinnedSteps: {
    pinDesktopMinWidth: 1024,
    stepScrollSpanPx: 300,
    scrub: 0.4,
  },

  /** Thông số cho FeatureCards (Lưới tính năng 3D) */
  features: {
    staggerDelaySec: 0.055,
    cardDurationSec: 0.42,
    tiltMaxDeg: 7.5,
  },

  /** Thông số cho HorizontalGallery & MarqueeBand */
  gallery: {
    centerScale: 1.05,
    pinScrub: 0.65,
    marqueeDurationSec: 32,
  },

  /** Thông số cho Máy tính Macro & Số liệu */
  calculator: {
    ringDurationSec: 0.55,
    counterDurationMs: 420,
    settlePulseScale: 1.028,
  },

  /** Thông số cho hạt macro ở CTA cuối trang */
  cta: {
    desktopParticleCount: 15,
    mobileParticleCount: 6,
    minFloatDurationSec: 10,
    maxFloatDurationSec: 17,
  },

  /** Thông số cho Con trỏ tùy biến trên máy tính */
  cursor: {
    baseSizePx: 22,
    hoverButtonScale: 1.85,
    hoverMediaScale: 2.35,
    springStiffness: 420,
    springDamping: 32,
  },
} as const;

export interface LandingCapabilities {
  shouldReduceMotion: boolean;
  hasFinePointer: boolean;
  isDesktop: boolean;
  isMobile: boolean;
}

/**
 * Phát hiện prefers-reduced-motion, thiết bị chuột (hover + fine pointer),
 * và kích thước viewport để giảm tải hợp lý trên điện thoại.
 */
export function useLandingCapabilities(): LandingCapabilities {
  const framerReduced = useReducedMotion();
  const [hasFinePointer, setHasFinePointer] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  });
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const pointerMql = window.matchMedia('(hover: hover) and (pointer: fine)');
    const updatePointer = () => setHasFinePointer(pointerMql.matches);
    const updateWidth = () => setViewportWidth(window.innerWidth);

    updatePointer();
    updateWidth();

    pointerMql.addEventListener?.('change', updatePointer);
    window.addEventListener('resize', updateWidth, { passive: true });
    return () => {
      pointerMql.removeEventListener?.('change', updatePointer);
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  return {
    shouldReduceMotion: Boolean(framerReduced),
    hasFinePointer,
    isDesktop: viewportWidth >= LANDING_MOTION_CONFIG.pinnedSteps.pinDesktopMinWidth,
    isMobile: viewportWidth < 768,
  };
}

/**
 * Tạm dừng animation nền / loop khi section ra khỏi vùng nhìn thấy (tối ưu 60fps).
 */
export function useInViewport(
  ref: RefObject<Element | null>,
  rootMargin: string = '120px'
): boolean {
  const [inView, setInView] = useState<boolean>(true);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView;
}

/**
 * Đếm số mượt bằng requestAnimationFrame (tôn trọng reduced-motion).
 */
export function useAnimatedCounter(
  target: number,
  options: {
    durationMs?: number;
    startFromZero?: boolean;
    enabled?: boolean;
  } = {}
): number {
  const { durationMs = 900, startFromZero = true, enabled = true } = options;
  const shouldReduceMotion = useReducedMotion();
  const [value, setValue] = useState<number>(() =>
    shouldReduceMotion || !enabled || !startFromZero ? target : 0
  );

  useEffect(() => {
    if (shouldReduceMotion || !enabled) {
      setValue(target);
      return;
    }

    const from = startFromZero ? 0 : value;
    if (from === target) return;
    const startedAt = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, shouldReduceMotion, enabled]);

  return value;
}
