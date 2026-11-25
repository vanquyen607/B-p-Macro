import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  ArrowLeft,
  FileEdit,
  Flag,
  History,
  LogOut,
  MessageSquare,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { AdminSessionInfo, fetchAdminMe } from '../../services/adminApi';
import { syncPublicFoodCatalog } from '../../services/foodCatalog';
import { NotFound404View } from './NotFound404View';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminFeedbackTab } from './AdminFeedbackTab';
import { AdminFoodReportsTab } from './AdminFoodReportsTab';
import { AdminFoodsTab } from './AdminFoodsTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminLandingCmsTab } from './AdminLandingCmsTab';
import { AdminAuditLogsTab } from './AdminAuditLogsTab';

type AdminTabId =
  | 'overview'
  | 'feedback'
  | 'reports'
  | 'foods'
  | 'users'
  | 'settings'
  | 'cms'
  | 'audit';

interface AdminPortalProps {
  user: User;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onExitToApp: () => void;
  onGoHome: () => void;
  onSignOut: () => Promise<void>;
}

const TAB_ITEMS: {
  id: AdminTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Tổng quan', icon: Activity },
  { id: 'feedback', label: 'Hộp thư góp ý', icon: MessageSquare },
  { id: 'reports', label: 'Báo số liệu sai', icon: Flag },
  { id: 'foods', label: 'Kho món ăn', icon: Utensils },
  { id: 'users', label: 'Người dùng', icon: Users },
  { id: 'settings', label: 'Cấu hình & AI', icon: Sliders },
  { id: 'cms', label: 'Nội dung Landing', icon: FileEdit },
  { id: 'audit', label: 'Nhật ký kiểm toán', icon: History },
];

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  darkMode,
  onToggleDarkMode,
  onExitToApp,
  onGoHome,
  onSignOut,
}) => {
  const [session, setSession] = useState<AdminSessionInfo | null>(null);
  const [authStatus, setAuthStatus] = useState<'checking' | 'authorized' | 'denied'>(
    'checking'
  );
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [quickEditRequest, setQuickEditRequest] = useState<{
    foodId: string;
    reportId?: string;
  } | null>(null);
  const [mfaHelpOpen, setMfaHelpOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAuthStatus('checking');
    fetchAdminMe(user)
      .then((info) => {
        if (cancelled) return;
        setSession(info);
        setAuthStatus('authorized');
      })
      .catch(() => {
        if (cancelled) return;
        setSession(null);
        setAuthStatus('denied');
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCatalogMutated = useCallback(async () => {
    await syncPublicFoodCatalog();
  }, []);

  if (authStatus === 'checking') {
    return (
      <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
        Đang xác thực quyền quản trị...
      </div>
    );
  }

  if (authStatus === 'denied' || !session) {
    return <NotFound404View onGoHome={onGoHome} />;
  }

  const currentTabLabel =
    TAB_ITEMS.find((t) => t.id === activeTab)?.label || 'Tổng quan';

  return (
    <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] text-[#14213D] dark:text-slate-100 flex flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="font-display text-2xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
              Bếp Macro
            </div>
            <div className="text-[11px] font-semibold text-[#FF4D3D]">
              Cổng quản trị · {session.role === 'admin' ? 'Admin' : 'Editor'}
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label="Đổi giao diện sáng tối"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-[#FFA400]" />
            ) : (
              <Moon className="w-4 h-4 text-[#2F6BFF]" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Điều hướng quản trị">
          {TAB_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#FF4D3D]' : ''
                  }`}
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <div className="truncate text-slate-500 dark:text-slate-400">
            {session.email}
          </div>
          <div className="flex items-center gap-1.5">
            {session.hasMfa ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A]">
                <ShieldCheck className="w-3.5 h-3.5" />
                2FA đã bật ({session.mfaFactorCount})
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setMfaHelpOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D97706] hover:underline"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Chưa bật 2FA · Xem hướng dẫn
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={onExitToApp}
              className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="w-3 h-3" />
              Ứng dụng
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <LogOut className="w-3 h-3" />
              Thoát
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Bar with Breadcrumb + Tablet Nav */}
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-400">Quản trị</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-[#14213D] dark:text-white">
              {currentTabLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!session.hasMfa && (
              <button
                type="button"
                onClick={() => setMfaHelpOpen(true)}
                className="min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-2.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap shrink-0"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-[#D97706]" />
                Khuyến nghị bật 2FA cho tài khoản Admin
              </button>
            )}
            <button
              type="button"
              onClick={onExitToApp}
              className="md:hidden min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Ứng dụng
            </button>
          </div>

          {/* Mobile / Small-tablet tab bar */}
          <div className="md:hidden w-full flex items-center gap-1 overflow-x-auto pt-1">
            {TAB_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                    : 'bg-[#F3F5F9] dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverviewTab
              user={user}
              onJumpTab={(t) => setActiveTab(t)}
            />
          )}
          {activeTab === 'feedback' && <AdminFeedbackTab user={user} />}
          {activeTab === 'reports' && (
            <AdminFoodReportsTab
              user={user}
              onQuickEditFood={(foodId, reportId) => {
                setQuickEditRequest({ foodId, reportId });
                setActiveTab('foods');
              }}
            />
          )}
          {activeTab === 'foods' && (
            <AdminFoodsTab
              user={user}
              role={session.role}
              quickEditRequest={quickEditRequest}
              onClearQuickEdit={() => setQuickEditRequest(null)}
              onCatalogMutated={handleCatalogMutated}
            />
          )}
          {activeTab === 'users' && (
            <AdminUsersTab user={user} role={session.role} />
          )}
          {activeTab === 'settings' && (
            <AdminSettingsTab user={user} role={session.role} />
          )}
          {activeTab === 'cms' && <AdminLandingCmsTab user={user} />}
          {activeTab === 'audit' && <AdminAuditLogsTab user={user} />}
        </main>
      </div>

      {/* 2FA Setup Guide Modal */}
      {mfaHelpOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#14213D] dark:text-white">
                Bật xác thực hai bước (2FA / MFA) cho tài khoản Admin
              </h3>
              <button
                type="button"
                onClick={() => setMfaHelpOpen(false)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <li>
                Nếu đăng nhập bằng Google ({session.email}): bật <strong>Xác minh 2 bước (2-Step Verification)</strong> trong Bảo mật Tài khoản Google.
              </li>
              <li>
                Để bật MFA cấp Firebase Auth (TOTP / SMS): vào <strong>Firebase Console → Authentication → Settings → Multi-factor authentication</strong>, bật TOTP hoặc SMS (yêu cầu Identity Platform).
              </li>
              <li>
                Sau khi kích hoạt, đăng xuất rồi đăng nhập lại để huy hiệu <strong>2FA đã bật</strong> hiển thị xanh ở thanh bên.
              </li>
            </ol>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setMfaHelpOpen(false)}
                className="min-h-[38px] rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 text-xs font-semibold"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
