import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import {
  FeedbackCategory,
  submitUserFeedback,
} from '../services/dataSync';

interface FeedbackModalProps {
  open: boolean;
  defaultEmail?: string;
  appMode?: string;
  onClose: () => void;
}

const CATEGORIES: { id: FeedbackCategory; label: string; hint: string }[] = [
  { id: 'bug', label: 'Báo lỗi', hint: 'Màn hình lỗi, lưu chậm hoặc hiển thị sai' },
  { id: 'food_data', label: 'Số liệu món ăn', hint: 'Sai kcal, thiếu món Việt quen thuộc' },
  { id: 'feature', label: 'Đề xuất tính năng', hint: 'Ý tưởng giúp app hữu ích hơn' },
  { id: 'other', label: 'Khác', hint: 'Câu hỏi hoặc góp ý chung' },
];

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  open,
  defaultEmail = '',
  appMode = 'app',
  onClose,
}) => {
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState(defaultEmail);
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successId, setSuccessId] = useState('');

  useEffect(() => {
    if (open) {
      setContactEmail((prev) => prev || defaultEmail);
      setErrorMsg('');
      setSuccessId('');
    }
  }, [open, defaultEmail]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (cleanTitle.length < 3) {
      setErrorMsg('Vui lòng nhập tiêu đề ngắn từ 3 ký tự trở lên.');
      return;
    }
    if (cleanMessage.length < 10) {
      setErrorMsg('Vui lòng mô tả chi tiết tối thiểu 10 ký tự để chúng tôi dễ xử lý.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitUserFeedback({
        category,
        title: cleanTitle,
        message: cleanMessage,
        contactEmail: contactEmail.trim() || undefined,
        diagnostics: includeDiagnostics
          ? {
              route: window.location.pathname || '/',
              viewport: `${window.innerWidth}x${window.innerHeight}`,
              userAgent: navigator.userAgent.slice(0, 180),
              appMode,
            }
          : undefined,
      });
      setSuccessId(res.id);
      setTitle('');
      setMessage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể gửi góp ý lúc này. Vui lòng thử lại sau.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Góp ý và Báo lỗi"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-[#14213D] dark:text-white">
            <MessageSquarePlus className="w-4 h-4 text-[#FF4D3D]" />
            <span>Góp ý &amp; Báo lỗi</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại góp ý"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successId ? (
          <div className="p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-[#19B37A] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Đã ghi nhận phản hồi của bạn!
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Cảm ơn bạn đã giúp Bếp Macro hoàn thiện hơn. Mã theo dõi:{' '}
                <strong className="font-mono text-[#14213D] dark:text-white">
                  {successId}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] text-sm font-semibold"
            >
              Đóng
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Phân loại phản hồi
              </span>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`min-h-[44px] text-left rounded-xl border px-3 py-2 transition-colors ${
                      category === c.id
                        ? 'border-[#FF4D3D] bg-[#FF4D3D]/8 dark:bg-[#FF4D3D]/15'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#14213D] dark:text-white">
                      {c.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {c.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="fb-title"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Tiêu đề ngắn
              </label>
              <input
                id="fb-title"
                type="text"
                required
                minLength={3}
                maxLength={120}
                placeholder="Ví dụ: Đề xuất thêm món Bún đậu mắm tôm"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="fb-message"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Mô tả chi tiết
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {message.length}/1500
                </span>
              </div>
              <textarea
                id="fb-message"
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                placeholder="Mô tả bước gặp lỗi hoặc thông tin món ăn cần bổ sung..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 p-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />
            </div>

            <div>
              <label
                htmlFor="fb-email"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Email nhận phản hồi (không bắt buộc)
              </label>
              <input
                id="fb-email"
                type="email"
                maxLength={150}
                placeholder="ten@email.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 text-sm text-[#14213D] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2F6BFF]"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDiagnostics}
                onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#2F6BFF]"
              />
              <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Đính kèm thông tin kỹ thuật ẩn danh (đường dẫn hiện tại, kích thước màn hình, trình duyệt) để dễ tái hiện lỗi. Không kèm ảnh hay dữ liệu nhật ký ăn uống.
              </span>
            </label>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#e84233] disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Đang gửi góp ý...' : 'Gửi góp ý'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
