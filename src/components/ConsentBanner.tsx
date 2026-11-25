import React, { useEffect, useState } from 'react';
import { BarChart2, ShieldCheck, X } from 'lucide-react';
import {
  AnalyticsConsent,
  getAnalyticsConsent,
  loadGA4IfPermitted,
  OPEN_CONSENT_EVENT,
  setAnalyticsConsent,
} from '../lib/analytics';

interface ConsentBannerProps {
  hasMobileBottomNav?: boolean;
  onOpenPrivacy: () => void;
}

export const ConsentBanner: React.FC<ConsentBannerProps> = ({
  hasMobileBottomNav = false,
  onOpenPrivacy,
}) => {
  const [visible, setVisible] = useState<boolean>(false);
  const [currentConsent, setCurrentConsent] = useState<AnalyticsConsent | null>(
    () => getAnalyticsConsent()
  );

  useEffect(() => {
    loadGA4IfPermitted();
    if (getAnalyticsConsent() === null) {
      setVisible(true);
    }

    const handleOpen = () => {
      setCurrentConsent(getAnalyticsConsent());
      setVisible(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, handleOpen);
  }, []);

  if (!visible) return null;

  const choose = (choice: AnalyticsConsent) => {
    setAnalyticsConsent(choice);
    setCurrentConsent(choice);
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cài đặt Cookie và Phân tích ẩn danh"
      className={`no-print fixed left-4 right-4 md:left-auto md:right-6 md:max-w-md z-50 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 space-y-3 ${
        hasMobileBottomNav ? 'bottom-20 md:bottom-5' : 'bottom-4 md:bottom-5'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#14213D] dark:text-white">
          <BarChart2 className="w-4 h-4 text-[#2F6BFF] shrink-0" />
          <span>Quyền riêng tư &amp; Thống kê truy cập</span>
        </div>
        {currentConsent !== null && (
          <button
            type="button"
            onClick={() => setVisible(false)}
            aria-label="Đóng bảng cài đặt cookie"
            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        Bếp Macro luôn dùng bộ nhớ thiết yếu trên thiết bị để giữ thực đơn và nhật ký của bạn. Nếu bạn đồng ý, chúng tôi bật thống kê ẩn danh (Google Analytics 4, không gắn email hay ảnh sức khỏe) để cải thiện trải nghiệm.
      </p>

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="inline-flex items-center gap-1 font-semibold text-[#2F6BFF] hover:underline underline-offset-2"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[#19B37A]" />
          Xem Chính sách quyền riêng tư
        </button>
        {currentConsent && (
          <span>
            Hiện tại:{' '}
            <strong className="text-[#14213D] dark:text-white">
              {currentConsent === 'granted' ? 'Đã bật phân tích' : 'Chỉ thiết yếu'}
            </strong>
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => choose('denied')}
          className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          Chỉ dùng thiết yếu
        </button>
        <button
          type="button"
          onClick={() => choose('granted')}
          className="min-h-[42px] rounded-xl bg-[#14213D] dark:bg-slate-100 px-3 py-2 text-xs font-semibold text-white dark:text-[#14213D] hover:opacity-90 transition-opacity"
        >
          Chấp nhận phân tích
        </button>
      </div>
    </aside>
  );
};
