import React, { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ScrollProgress } from './ScrollProgress';
import { LANDING_MOTION_CONFIG, useLandingCapabilities } from './motionConfig';

interface LandingNavbarProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onStartFree: () => void;
  onOpenLogin: () => void;
  onScrollToTarget?: (target: string | number) => void;
}

const NAV_LINKS = [
  { href: '#cach-hoat-dong', label: 'Cách hoạt động' },
  { href: '#tinh-nang', label: 'Tính năng' },
  { href: '#mon-an', label: 'Món ăn' },
  { href: '#hoi-dap', label: 'Hỏi đáp' },
];

export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  darkMode,
  onToggleDarkMode,
  onStartFree,
  onOpenLogin,
  onScrollToTarget,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { shouldReduceMotion } = useLandingCapabilities();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    target: string | number
  ) => {
    if (onScrollToTarget) {
      e.preventDefault();
      onScrollToTarget(target);
    }
    setMobileOpen(false);
  };

  const renderThemeIcon = () => (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={darkMode ? 'sun' : 'moon'}
        initial={
          shouldReduceMotion ? false : { opacity: 0, rotate: -45, scale: 0.7 }
        }
        animate={{ opacity: 1, rotate: 0, scale: 1 }}
        exit={
          shouldReduceMotion ? undefined : { opacity: 0, rotate: 45, scale: 0.7 }
        }
        transition={{
          duration: 0.18,
          ease: LANDING_MOTION_CONFIG.easings.expoOut,
        }}
        className="inline-flex items-center justify-center"
      >
        {darkMode ? (
          <Sun className="w-4 h-4 text-[#FFA400]" />
        ) : (
          <Moon className="w-4 h-4 text-[#2F6BFF]" />
        )}
      </motion.span>
    </AnimatePresence>
  );

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 ${
        scrolled || mobileOpen
          ? 'bg-white/85 dark:bg-[#0B1120]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 shadow-sm'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, 0)}
          className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14213D] dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-md"
        >
          Bếp Macro
        </a>

        {/* Desktop Nav Links */}
        <nav
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          aria-label="Điều hướng trang giới thiệu"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleLinkClick(e, link.href)}
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#14213D] dark:hover:text-white underline-offset-4 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] rounded-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={
              darkMode
                ? 'Chuyển sang giao diện sáng'
                : 'Chuyển sang giao diện tối'
            }
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
          >
            {renderThemeIcon()}
          </button>
          <button
            type="button"
            onClick={onOpenLogin}
            className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-[#14213D] dark:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={onStartFree}
            data-cursor="cta"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FF4D3D] hover:bg-[#e84233] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
          >
            Bắt đầu miễn phí
          </button>
        </div>

        {/* Mobile Hamburger */}
        <div className="flex md:hidden items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={
              darkMode
                ? 'Chuyển sang giao diện sáng'
                : 'Chuyển sang giao diện tối'
            }
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
          >
            {renderThemeIcon()}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#14213D] dark:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Scroll Progress Bar */}
      <ScrollProgress />

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white dark:bg-[#0B1120] border-t border-slate-200 dark:border-slate-800 px-4 py-4 space-y-2 shadow-lg">
          <nav className="flex flex-col space-y-1" aria-label="Menu di động">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleLinkClick(e, link.href)}
                className="min-h-[44px] flex items-center px-3 rounded-xl text-sm font-semibold text-[#14213D] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenLogin();
              }}
              className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-[#14213D] dark:text-white"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onStartFree();
              }}
              className="min-h-[44px] rounded-xl bg-[#FF4D3D] text-white text-sm font-semibold"
            >
              Bắt đầu miễn phí
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
