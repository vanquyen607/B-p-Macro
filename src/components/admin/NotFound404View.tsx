import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface NotFound404ViewProps {
  onGoHome: () => void;
}

export const NotFound404View: React.FC<NotFound404ViewProps> = ({
  onGoHome,
}) => {
  return (
    <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] text-[#14213D] dark:text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
        <div className="font-display text-6xl font-extrabold tracking-tight text-[#14213D] dark:text-white tabular-nums">
          404
        </div>
        <h1 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
          Không tìm thấy trang
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          Đường dẫn bạn truy cập không tồn tại hoặc bạn không có quyền truy cập nội dung này.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay về trang chủ
          </button>
        </div>
      </div>
    </div>
  );
};
