import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Utensils } from 'lucide-react';
import { usePublicConfig } from '../../services/publicConfig';
import { sanitizeImageSrc } from '../../utils/urlSafety';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

export const HorizontalGallery: React.FC = () => {
  const {
    landingCms: { gallery: dishes },
  } = usePublicConfig();

  const sectionRef = useRef<HTMLElement | null>(null);
  const pinWrapperRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  const { shouldReduceMotion, isDesktop } = useLandingCapabilities();
  const canPinHorizontal =
    isDesktop &&
    !shouldReduceMotion &&
    LANDING_MOTION_CONFIG.effects.horizontalGallery &&
    dishes.length > 1;

  const [loadedIds, setLoadedIds] = useState<Record<string, boolean>>({});
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const [touchedId, setTouchedId] = useState<string | null>(null);

  // GSAP ScrollTrigger ghim section và kéo ngang dải ảnh + phóng nhẹ ảnh ở giữa màn hình
  useEffect(() => {
    if (!canPinHorizontal) return;
    if (!pinWrapperRef.current || !trackRef.current) return;

    let cancelled = false;
    let ctxRevert: (() => void) | undefined;

    void (async () => {
      try {
        const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
          import('gsap'),
          import('gsap/ScrollTrigger'),
        ]);
        if (cancelled || !pinWrapperRef.current || !trackRef.current) return;

        gsap.registerPlugin(ScrollTrigger);

        const trackEl = trackRef.current;
        const pinEl = pinWrapperRef.current;
        const centerMaxScale = LANDING_MOTION_CONFIG.gallery.centerScale;

        const updateCenterScales = () => {
          const vpCenter = window.innerWidth / 2;
          const maxDist = Math.max(320, window.innerWidth * 0.45);
          cardRefs.current.forEach((card) => {
            if (!card) return;
            const rect = card.getBoundingClientRect();
            const cardCenter = rect.left + rect.width / 2;
            const distRatio = Math.min(1, Math.abs(cardCenter - vpCenter) / maxDist);
            const scale = 1 + (centerMaxScale - 1) * (1 - distRatio * distRatio);
            gsap.set(card, { scale });
          });
        };

        const ctx = gsap.context(() => {
          const getDistance = () =>
            Math.max(0, trackEl.scrollWidth - pinEl.clientWidth + 48);

          gsap.to(trackEl, {
            x: () => -getDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: pinEl,
              start: 'top 92px',
              end: () => `+=${Math.max(500, getDistance() + 260)}`,
              pin: true,
              scrub: LANDING_MOTION_CONFIG.gallery.pinScrub,
              invalidateOnRefresh: true,
              anticipatePin: 1,
              onUpdate: updateCenterScales,
              onRefresh: updateCenterScales,
            },
          });
        }, sectionRef);

        ctxRevert = () => ctx.revert();
        ScrollTrigger.refresh();
      } catch {
        // Fallback tự nhiên về cuộn ngang snap-x
      }
    })();

    return () => {
      cancelled = true;
      ctxRevert?.();
    };
  }, [canPinHorizontal, dishes.length]);

  const scrollByCard = (dir: -1 | 1) => {
    if (canPinHorizontal && sectionRef.current) {
      window.scrollBy({
        top: dir * 320,
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
      });
      return;
    }
    if (!trackRef.current) return;
    trackRef.current.scrollBy({
      left: dir * 340,
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <section
      ref={sectionRef}
      id="mon-an"
      className="relative py-16 sm:py-24 overflow-hidden"
    >
      <div
        ref={pinWrapperRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-semibold text-[#2F6BFF] dark:text-blue-400">
              Thư viện món ăn thuần Việt (mẫu minh họa)
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
              Ăn món quen thuộc, vẫn kiểm soát gọn macro
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {canPinHorizontal
                ? 'Cuộn trang hoặc rê chuột vào từng món để xem chi tiết calo và thanh tỷ lệ đạm, tinh bột, chất béo.'
                : 'Rê chuột hoặc chạm vào từng món để xem chi tiết năng lượng và thanh đạm, tinh bột, chất béo trên một khẩu phần mẫu.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Cuộn sang trái danh sách món ăn"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Cuộn sang phải danh sách món ăn"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[#14213D] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className={canPinHorizontal ? 'overflow-visible' : 'overflow-hidden'}>
          <div
            ref={trackRef}
            className={`flex gap-5 pb-4 will-change-transform ${
              canPinHorizontal
                ? 'w-max py-3'
                : 'overflow-x-auto snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 scroll-smooth'
            }`}
          >
            {dishes.map((dish, idx) => {
              const safeImg = sanitizeImageSrc(dish.imageUrl);
              const isBroken = brokenIds[dish.id] || !safeImg;
              const isLoaded = Boolean(loadedIds[dish.id]);
              const isActiveTouch = touchedId === dish.id;

              const pKcal = dish.protein * 4;
              const cKcal = dish.carbs * 4;
              const fKcal = dish.fat * 9;
              const sumKcal = Math.max(1, pKcal + cKcal + fKcal);
              const pRatio = Math.min(1, Math.max(0.08, pKcal / sumKcal));
              const cRatio = Math.min(1, Math.max(0.08, cKcal / sumKcal));
              const fRatio = Math.min(1, Math.max(0.08, fKcal / sumKcal));

              return (
                <article
                  key={dish.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  tabIndex={0}
                  data-cursor="media"
                  onClick={() =>
                    setTouchedId((prev) => (prev === dish.id ? null : dish.id))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setTouchedId((prev) => (prev === dish.id ? null : dish.id));
                    }
                  }}
                  aria-label={`${dish.name}, ${dish.serving}, ${dish.calories} kcal`}
                  className="group relative snap-start shrink-0 w-[285px] sm:w-[320px] h-[380px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-lg cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] will-change-transform"
                >
                  {/* Skeleton shimmer trong lúc ảnh chưa tải xong (thay cho spinner) */}
                  {!isLoaded && !isBroken && (
                    <div
                      aria-hidden="true"
                      className="skeleton-shimmer absolute inset-0 bg-slate-200 dark:bg-slate-800"
                    />
                  )}

                  {!isBroken && safeImg ? (
                    <img
                      src={safeImg}
                      alt={dish.alt}
                      width={640}
                      height={760}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onLoad={() =>
                        setLoadedIds((prev) => ({ ...prev, [dish.id]: true }))
                      }
                      onError={() =>
                        setBrokenIds((prev) => ({ ...prev, [dish.id]: true }))
                      }
                      className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${
                        isLoaded ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-900 flex flex-col items-center justify-center gap-2 text-slate-400">
                      <Utensils className="w-10 h-10" />
                      <span className="text-xs font-medium">{dish.name}</span>
                    </div>
                  )}

                  {/* Scrim bảo vệ độ tương phản chữ >= 4.5:1 */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/15"
                  />

                  {/* Thông tin món & Thanh Macro chạy mượt bằng scaleX */}
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white space-y-3">
                    <div>
                      <div className="text-xs text-slate-300 tabular-nums">
                        {dish.serving}
                      </div>
                      <h3 className="font-display text-2xl font-bold leading-tight mt-0.5">
                        {dish.name}
                      </h3>
                    </div>

                    <div
                      className={`pt-2.5 border-t border-white/20 transition-all duration-300 ${
                        isActiveTouch
                          ? 'opacity-100 translate-y-0'
                          : 'sm:opacity-90 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 sm:group-focus-visible:opacity-100 sm:group-focus-visible:translate-y-0'
                      }`}
                    >
                      <div className="flex items-baseline justify-between mb-2">
                        <span className="text-xs text-slate-300">Năng lượng</span>
                        <span className="font-display text-2xl font-extrabold tabular-nums text-white">
                          {dish.calories} kcal
                        </span>
                      </div>

                      {/* 3 Thanh macro chạy bằng scaleX khi hover / chạm / focus */}
                      <div className="space-y-1.5 text-[11px] tabular-nums">
                        {[
                          {
                            label: 'Đạm',
                            val: dish.protein,
                            ratio: pRatio,
                            color: '#2F6BFF',
                            textColor: '#8FB2FF',
                          },
                          {
                            label: 'Tinh bột',
                            val: dish.carbs,
                            ratio: cRatio,
                            color: '#FFA400',
                            textColor: '#FFC966',
                          },
                          {
                            label: 'Chất béo',
                            val: dish.fat,
                            ratio: fRatio,
                            color: '#19B37A',
                            textColor: '#66E3B4',
                          },
                        ].map((bar) => (
                          <div key={bar.label} className="space-y-0.5">
                            <div className="flex items-center justify-between">
                              <span
                                className="font-semibold"
                                style={{ color: bar.textColor }}
                              >
                                {bar.label}
                              </span>
                              <span className="font-bold text-white">
                                {bar.val}g
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                              <div
                                className={`h-full w-full rounded-full origin-left transition-transform duration-500 ease-out ${
                                  isActiveTouch
                                    ? 'scale-x-100'
                                    : 'sm:scale-x-[0.35] sm:group-hover:scale-x-100 sm:group-focus-visible:scale-x-100'
                                }`}
                                style={{
                                  backgroundColor: bar.color,
                                }}
                              >
                                <div
                                  className="h-full w-full rounded-full origin-left"
                                  style={{
                                    transform: `scaleX(${bar.ratio})`,
                                    backgroundColor: bar.color,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
