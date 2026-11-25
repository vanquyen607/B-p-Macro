import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { LegalDocumentId, OPERATOR_INFO } from '../../data/legalDocuments';
import { openAnalyticsPreferences } from '../../lib/analytics';
import { FeedbackModal } from '../FeedbackModal';
import { LegalDocumentModal } from '../legal/LegalDocumentsView';
import { NutritionSourcesModal } from '../legal/NutritionSourcesView';

interface LandingFooterProps {
  onOpenLegalPage?: (docId: LegalDocumentId) => void;
  onOpenSourcesPage?: () => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({
  onOpenLegalPage,
  onOpenSourcesPage,
}) => {
  const [legalDoc, setLegalDoc] = useState<LegalDocumentId | null>(null);
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const handleOpenDoc = (docId: LegalDocumentId) => {
    if (onOpenLegalPage) {
      onOpenLegalPage(docId);
    } else {
      setLegalDoc(docId);
    }
  };

  const handleOpenSources = () => {
    if (onOpenSourcesPage) {
      onOpenSourcesPage();
    } else {
      setSourcesModalOpen(true);
    }
  };

  return (
    <footer className="bg-[#F3F5F9] dark:bg-[#0B1120] border-t border-slate-200 dark:border-slate-800 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          <div className="space-y-2 max-w-md">
            <div className="font-display text-2xl font-extrabold text-[#14213D] dark:text-white">
              Bếp Macro
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Thực đơn món Việt và nhật ký dinh dưỡng cho người tập gym, chơi thể thao và ăn kiêng.
            </p>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
              <div>Đơn vị vận hành: {OPERATOR_INFO.operatorName}</div>
              <div>Liên hệ: {OPERATOR_INFO.contactEmail}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <a
              href="#cach-hoat-dong"
              className="hover:text-[#14213D] dark:hover:text-white"
            >
              Cách hoạt động
            </a>
            <a
              href="#tinh-nang"
              className="hover:text-[#14213D] dark:hover:text-white"
            >
              Tính năng
            </a>
            <button
              type="button"
              onClick={handleOpenSources}
              className="hover:text-[#14213D] dark:hover:text-white underline-offset-4 hover:underline"
            >
              Nguồn dinh dưỡng
            </button>
            <button
              type="button"
              onClick={() => handleOpenDoc('privacy')}
              className="hover:text-[#14213D] dark:hover:text-white underline-offset-4 hover:underline"
            >
              Chính sách quyền riêng tư
            </button>
            <button
              type="button"
              onClick={() => handleOpenDoc('terms')}
              className="hover:text-[#14213D] dark:hover:text-white underline-offset-4 hover:underline"
            >
              Điều khoản sử dụng
            </button>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="hover:text-[#14213D] dark:hover:text-white underline-offset-4 hover:underline"
            >
              Góp ý / Báo lỗi
            </button>
            <button
              type="button"
              onClick={openAnalyticsPreferences}
              className="hover:text-[#14213D] dark:hover:text-white underline-offset-4 hover:underline"
            >
              Cài đặt Cookie
            </button>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-start gap-2 max-w-2xl">
            <ShieldCheck className="w-4 h-4 text-[#19B37A] shrink-0 mt-0.5" />
            <span>
              Ứng dụng chỉ mang tính tham khảo, không thay thế bác sĩ hoặc chuyên gia dinh dưỡng.
            </span>
          </div>
          <div>© {new Date().getFullYear()} Bếp Macro</div>
        </div>
      </div>

      <LegalDocumentModal docId={legalDoc} onSelectDoc={setLegalDoc} />
      <NutritionSourcesModal
        open={sourcesModalOpen}
        onClose={() => setSourcesModalOpen(false)}
      />
      <FeedbackModal
        open={feedbackOpen}
        appMode="landing"
        onClose={() => setFeedbackOpen(false)}
      />
    </footer>
  );
};
