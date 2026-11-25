import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { captureAppException } from '../lib/monitoring';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    captureAppException(error, {
      componentStack: errorInfo.componentStack || '',
      route: typeof window !== 'undefined' ? window.location.pathname : '/',
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <div className="flex items-center gap-3 text-[#FF4D3D]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#14213D] dark:text-slate-100">
                Đã xảy ra sự cố
              </h2>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Ứng dụng gặp trục trặc tạm thời khi xử lý dữ liệu. Dữ liệu của bạn vẫn an toàn trên thiết bị hoặc đám mây.
            </p>
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e84233] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Tải lại ứng dụng
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/';
                }}
                className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-[#14213D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Home className="w-4 h-4" />
                Trang chủ
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
