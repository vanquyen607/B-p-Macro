import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type Lenis from 'lenis';
import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { CalculatorDraft, LandingCalculator } from './LandingCalculator';
import { LandingSteps } from './LandingSteps';
import { LandingFeatures } from './LandingFeatures';
import { LandingGallery } from './LandingGallery';
import { LandingAudience } from './LandingAudience';
import { LandingFAQ } from './LandingFAQ';
import { LandingCTA } from './LandingCTA';
import { LandingFooter } from './LandingFooter';
import { MarqueeBand } from './MarqueeBand';
import { CursorFollower } from './CursorFollower';
import { AnnouncementBanner } from '../AnnouncementBanner';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

interface LandingPageProps {
  darkMode: boolean;
  hasGuestProfile: boolean;
  onToggleDarkMode: () => void;
  onStartFree: () => void;
  onOpenLogin: () => void;
  onContinueGuest: () => void;
  onSaveCalculatorToOnboarding: (draft: CalculatorDraft) => void;
  onOpenLegalPage?: (docId: 'privacy' | 'terms') => void;
  onOpenSourcesPage?: () => void;
}

type SectionTone = 'base' | 'cobalt' | 'warm' | 'emerald';

const SECTION_TONE_CLASSES: Record<SectionTone, string> = {
  base: 'bg-[#F3F5F9] dark:bg-[#0B1120]',
  cobalt: 'bg-[#EEF3FB] dark:bg-[#0E172A]',
  warm: 'bg-[#F7F4EE] dark:bg-[#101829]',
  emerald: 'bg-[#EFF7F4] dark:bg-[#0C1924]',
};

/** Đường cong chuyển tiếp tinh tế giữa các phân khu */
const SectionCurveDivider: React.FC<{ flip?: boolean }> = ({ flip = false }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none w-full overflow-hidden leading-none ${
      flip ? 'rotate-180' : ''
    }`}
  >
    <svg
      viewBox="0 0 1440 48"
      preserveAspectRatio="none"
      className="block w-full h-6 sm:h-10 text-white/55 dark:text-slate-900/50"
    >
      <path
        fill="currentColor"
        d="M0,48 L0,22 C360,48 1080,-4 1440,22 L1440,48 Z"
      />
    </svg>
  </div>
);

export const LandingPage: React.FC<LandingPageProps> = ({
  darkMode,
  hasGuestProfile,
  onToggleDarkMode,
  onStartFree,
  onOpenLogin,
  onContinueGuest,
  onSaveCalculatorToOnboarding,
  onOpenLegalPage,
  onOpenSourcesPage,
}) => {
  const { shouldReduceMotion } = useLandingCapabilities();
  const lenisRef = useRef<Lenis | null>(null);
  const [activeTone, setActiveTone] = useState<SectionTone>('base');

  // Khởi tạo cuộn mượt Lenis đồng bộ với GSAP ScrollTrigger (tự tắt khi reduced-motion)
  useEffect(() => {
    if (shouldReduceMotion || !LANDING_MOTION_CONFIG.effects.smoothScroll) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lenisInstance: Lenis | null = null;
    let scrollTriggerMod: { ScrollTrigger?: { update: () => void } } | null =
      null;

    void (async () => {
      try {
        const [{ default: LenisCtor }, stImport] = await Promise.all([
          import('lenis'),
          import('gsap/ScrollTrigger').catch(() => null),
        ]);
        if (cancelled) return;

        scrollTriggerMod = stImport;
        lenisInstance = new LenisCtor({
          duration: LANDING_MOTION_CONFIG.lenis.duration,
          wheelMultiplier: LANDING_MOTION_CONFIG.lenis.wheelMultiplier,
          touchMultiplier: LANDING_MOTION_CONFIG.lenis.touchMultiplier,
          smoothWheel: true,
        });
        lenisRef.current = lenisInstance;

        if (scrollTriggerMod?.ScrollTrigger) {
          lenisInstance.on('scroll', scrollTriggerMod.ScrollTrigger.update);
        }

        const raf = (time: number) => {
          lenisInstance?.raf(time);
          rafId = requestAnimationFrame(raf);
        };
        rafId = requestAnimationFrame(raf);
      } catch {
        // Fallback tự nhiên về native browser scroll
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (lenisInstance) {
        if (scrollTriggerMod?.ScrollTrigger) {
          lenisInstance.off('scroll', scrollTriggerMod.ScrollTrigger.update);
        }
        lenisInstance.destroy();
      }
      lenisRef.current = null;
    };
  }, [shouldReduceMotion]);

  // Đổi màu nền mượt theo section đang xem trên viewport
  useEffect(() => {
    if (
      !LANDING_MOTION_CONFIG.effects.sectionTransitions ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const targets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-section-tone]')
    );
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const tone = entry.target.getAttribute(
              'data-section-tone'
            ) as SectionTone | null;
            if (tone && SECTION_TONE_CLASSES[tone]) {
              setActiveTone(tone);
            }
          }
        }
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.01 }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleScrollToTarget = useCallback(
    (target: string | number) => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, {
          offset: typeof target === 'string' ? -64 : 0,
        });
        return;
      }

      if (typeof target === 'number') {
        window.scrollTo({
          top: target,
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
        });
        return;
      }

      const el = document.querySelector(target);
      el?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    },
    [shouldReduceMotion]
  );

  const toneBgClass = LANDING_MOTION_CONFIG.effects.sectionTransitions
    ? SECTION_TONE_CLASSES[activeTone]
    : SECTION_TONE_CLASSES.base;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen overflow-x-clip text-[#14213D] dark:text-slate-100 transition-colors duration-700 ${toneBgClass}`}
      >
        <CursorFollower />

        <LandingNavbar
          darkMode={darkMode}
          onToggleDarkMode={onToggleDarkMode}
          onStartFree={onStartFree}
          onOpenLogin={onOpenLogin}
          onScrollToTarget={handleScrollToTarget}
        />

        <main>
          <div className="pt-20 -mb-16 sm:-mb-20 relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 empty:hidden">
            <AnnouncementBanner scope="landing" />
          </div>

          <div data-section-tone="base">
            <LandingHero
              onStartFree={onStartFree}
              hasGuestProfile={hasGuestProfile}
              onContinueGuest={onContinueGuest}
            />
          </div>

          <MarqueeBand />

          <div data-section-tone="cobalt">
            <LandingCalculator
              onSaveAndCreateMenu={onSaveCalculatorToOnboarding}
            />
          </div>

          <SectionCurveDivider />

          <div data-section-tone="base">
            <LandingSteps />
          </div>

          <div data-section-tone="cobalt">
            <LandingFeatures />
          </div>

          <MarqueeBand reverse />

          <div data-section-tone="warm">
            <LandingGallery />
          </div>

          <SectionCurveDivider flip />

          <div data-section-tone="emerald">
            <LandingAudience />
          </div>

          <div data-section-tone="base">
            <LandingFAQ />
          </div>

          <div data-section-tone="cobalt">
            <LandingCTA onStartFree={onStartFree} onOpenLogin={onOpenLogin} />
          </div>
        </main>

        <LandingFooter
          onOpenLegalPage={onOpenLegalPage}
          onOpenSourcesPage={onOpenSourcesPage}
        />
      </div>
    </MotionConfig>
  );
};
