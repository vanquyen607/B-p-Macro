import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePublicConfig } from '../../services/publicConfig';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

export const LandingFAQ: React.FC = () => {
  const {
    landingCms: { faqs },
  } = usePublicConfig();
  const [openId, setOpenId] = useState<string | null>(() => faqs[0]?.id ?? null);
  const { shouldReduceMotion } = useLandingCapabilities();
  const animateFaq =
    LANDING_MOTION_CONFIG.effects.faqAccordion && !shouldReduceMotion;

  return (
    <section id="hoi-dap" className="py-16 sm:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <p className="text-xs sm:text-sm font-semibold text-[#2F6BFF] dark:text-blue-400">
            Hỏi đáp thường gặp
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#14213D] dark:text-white text-balance">
            Giải đáp nhanh trước khi bạn bắt đầu
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const btnId = `faq-btn-${item.id}`;
            return (
              <div
                key={item.id}
                className={`rounded-2xl bg-white dark:bg-slate-900 border transition-colors duration-200 ${
                  isOpen
                    ? 'border-slate-300 dark:border-slate-700 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <h3>
                  <button
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="w-full min-h-[56px] px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left font-semibold text-base text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2F6BFF]"
                  >
                    <span>{item.q}</span>
                    <motion.span
                      aria-hidden="true"
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={
                        animateFaq
                          ? {
                              duration: 0.24,
                              ease: LANDING_MOTION_CONFIG.easings.expoOut,
                            }
                          : { duration: 0 }
                      }
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-[#FF4D3D]/12 text-[#FF4D3D]'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <ChevronDown className="w-5 h-5" />
                    </motion.span>
                  </button>
                </h3>

                {/* Chỉ animate transform & opacity (không animate height/width) */}
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      initial={
                        animateFaq
                          ? { opacity: 0, y: -8, scaleY: 0.96 }
                          : false
                      }
                      animate={{ opacity: 1, y: 0, scaleY: 1 }}
                      exit={
                        animateFaq
                          ? { opacity: 0, y: -6, scaleY: 0.96 }
                          : undefined
                      }
                      transition={{
                        duration: 0.22,
                        ease: LANDING_MOTION_CONFIG.easings.expoOut,
                      }}
                      className="origin-top overflow-hidden will-change-transform"
                    >
                      <div className="px-5 sm:px-6 pb-5 pt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800">
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
