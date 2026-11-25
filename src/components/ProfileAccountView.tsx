import React, { useRef, useState } from 'react';
import { User, sendEmailVerification } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  Edit3,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from '../data/vietnameseFoods';
import {
  AllergenType,
  BodyProgressEntry,
  DailyLog,
  DailyMealPlan,
  DietPreference,
  ReminderSettings,
  UserProfile,
  WeeklyMealPlan,
} from '../types/nutrition';
import {
  exportAllDataAsJSON,
  exportLogsAsCSV,
  LocalGuestStore,
  parseAndValidateBackupJSON,
} from '../services/dataSync';
import { openAnalyticsPreferences } from '../lib/analytics';
import { PushPermissionState } from '../hooks/useReminders';
import { DietAllergyPanel } from './DietAllergyPanel';
import { FeedbackModal } from './FeedbackModal';
import { PWAInstallButton } from './PWAInstallButton';
import { RemindersPanel } from './RemindersPanel';
import { LegalDocumentId } from '../data/legalDocuments';
import { LegalDocumentModal } from './legal/LegalDocumentsView';
import { NutritionSourcesModal } from './legal/NutritionSourcesView';

interface ProfileAccountViewProps {
  user: User | null;
  hasAdminAccess?: boolean;
  onOpenAdminPortal?: () => void;
  profile: UserProfile;
  logsByDate: Record<string, DailyLog>;
  plansByDate: Record<string, DailyMealPlan>;
  weeklyPlansByWeek: Record<string, WeeklyMealPlan>;
  bodyProgress: BodyProgressEntry[];
  reminderSettings: ReminderSettings;
  pushPermission: PushPermissionState;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onEditProfile: () => void;
  onUpdateDietSettings: (next: {
    dietPreferences: DietPreference[];
    allergies: AllergenType[];
    dislikedFoods: string[];
  }) => void;
  onUpdateReminderSettings: (next: ReminderSettings) => void;
  onRequestPushPermission: () => Promise<PushPermissionState>;
  onSendTestNotification: () => Promise<boolean>;
  onOpenAuth: (mode?: 'login' | 'register' | 'reset') => void;
  onSignOut: () => void;
  onDeleteAllDataAndAccount: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onRestoreBackup: (restored: LocalGuestStore) => Promise<void>;
}

export const ProfileAccountView: React.FC<ProfileAccountViewProps> = ({
  user,
  hasAdminAccess = false,
  onOpenAdminPortal,
  profile,
  logsByDate,
  plansByDate,
  weeklyPlansByWeek,
  bodyProgress,
  reminderSettings,
  pushPermission,
  darkMode,
  onToggleDarkMode,
  onEditProfile,
  onUpdateDietSettings,
  onUpdateReminderSettings,
  onRequestPushPermission,
  onSendTestNotification,
  onOpenAuth,
  onSignOut,
  onDeleteAllDataAndAccount,
  onRefreshVerification,
  onRestoreBackup,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [legalDoc, setLegalDoc] = useState<LegalDocumentId | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportBackup = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('Tệp sao lưu quá lớn (tối đa 5 MB).');
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    setRestoreLoading(true);
    try {
      const text = await file.text();
      const restored = parseAndValidateBackupJSON(
        text,
        user?.uid || 'guest'
      );
      await onRestoreBackup(restored);
      setStatusMessage('Đã khôi phục dữ liệu từ bản sao lưu JSON thành công!');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Không thể đọc tệp sao lưu JSON.'
      );
    } finally {
      setRestoreLoading(false);
    }
  };

  const activityLabel =
    ACTIVITY_OPTIONS.find((a) => a.value === profile.activityLevel)?.label || '';
  const goalLabel =
    GOAL_OPTIONS.find((g) => g.value === profile.goal)?.label || '';

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorMessage('');
    try {
      await sendEmailVerification(user);
      setStatusMessage(
        'Đã gửi lại email xác minh. Vui lòng kiểm tra hộp thư đến.'
      );
    } catch {
      setErrorMessage('Vui lòng đợi một lát trước khi gửi lại email xác minh.');
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteLoading(true);
    setErrorMessage('');
    try {
      await onDeleteAllDataAndAccount();
      setConfirmDeleteOpen(false);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/requires-recent-login') {
        setErrorMessage(
          'Để bảo mật, vui lòng đăng xuất rồi đăng nhập lại ngay trước khi xóa tài khoản.'
        );
      } else {
        setErrorMessage(
          'Không thể xóa tài khoản lúc này. Vui lòng thử đăng nhập lại.'
        );
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14213D] dark:text-white">
          Cá nhân & Tài khoản
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Quản lý mục tiêu dinh dưỡng, đồng bộ đám mây, giao diện và dữ liệu cá nhân
        </p>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3.5 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Account Sync & Preferences */}
        <div className="lg:col-span-6 space-y-5">
          {/* Account Card */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                  Tài khoản & Đồng bộ
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {user
                    ? user.emailVerified
                      ? 'Đang đồng bộ trực tiếp giữa điện thoại và máy tính'
                      : 'Tài khoản Email cần xác minh để bật đồng bộ đám mây'
                    : 'Đang ở chế độ dùng thử (lưu trên thiết bị này)'}
                </p>
              </div>
              {user && user.emailVerified ? (
                <Cloud className="w-6 h-6 text-[#19B37A] shrink-0" />
              ) : (
                <CloudOff className="w-6 h-6 text-slate-400 shrink-0" />
              )}
            </div>

            {!user ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Đăng nhập hoặc tạo tài khoản miễn phí để sao lưu thực đơn, nhật ký và đồng bộ sang thiết bị khác. Toàn bộ dữ liệu dùng thử hiện tại sẽ được chuyển lên tự động.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e84233] transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    Đăng nhập / Đăng ký
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3.5 text-sm">
                  <div className="font-semibold text-[#14213D] dark:text-white">
                    {user.displayName || profile.displayName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {user.email}
                  </div>
                </div>

                {!user.emailVerified && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <p>
                      Vui lòng mở liên kết trong email xác minh để kích hoạt đồng bộ Firestore. Dữ liệu vẫn được giữ an toàn trên máy trong lúc chờ xác minh.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onRefreshVerification}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] text-white px-3 py-1.5 font-semibold"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Tôi đã xác minh
                      </button>
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        className="min-h-[38px] rounded-lg border border-amber-400 px-3 py-1.5 font-semibold"
                      >
                        Gửi lại email
                      </button>
                    </div>
                  </div>
                )}

                {hasAdminAccess && onOpenAdminPortal && (
                  <button
                    type="button"
                    onClick={onOpenAdminPortal}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14213D] dark:bg-slate-100 text-sm font-semibold text-white dark:text-[#14213D] hover:opacity-90 transition-opacity"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#FF4D3D]" />
                    Mở Cổng quản trị (/admin)
                  </button>
                )}

                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>
            )}
          </section>

          {/* Display & PWA Install */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
              Giao diện & Ứng dụng
            </h2>

            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#14213D] dark:text-white">
                  Chế độ tối (Dark Mode)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Dịu mắt khi ghi nhật ký buổi tối
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label="Chuyển đổi chế độ sáng tối"
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {darkMode ? (
                  <>
                    <Sun className="w-4 h-4 text-[#FFA400]" />
                    Chuyển Sáng
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[#2F6BFF]" />
                    Chuyển Tối
                  </>
                )}
              </button>
            </div>

            <PWAInstallButton />
          </section>

          {/* Reminders & Zalo OA Integration */}
          <RemindersPanel
            profile={profile}
            settings={reminderSettings}
            pushPermission={pushPermission}
            onUpdateSettings={onUpdateReminderSettings}
            onRequestPushPermission={onRequestPushPermission}
            onSendTestNotification={onSendTestNotification}
          />
        </div>

        {/* Right Column: Body Profile, Data Export, Deletion & Disclaimer */}
        <div className="lg:col-span-6 space-y-5">
          {/* Nutrition Targets Summary */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Chỉ số & Mục tiêu cá nhân
              </h2>
              <button
                type="button"
                onClick={onEditProfile}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#2F6BFF]/10 text-[#2F6BFF] px-3 py-1.5 text-xs font-semibold hover:bg-[#2F6BFF]/20"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Chỉnh sửa
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <dt className="text-xs text-slate-500">Thông số cơ thể</dt>
                <dd className="font-semibold text-[#14213D] dark:text-white mt-0.5 tabular-nums">
                  {profile.gender === 'male' ? 'Nam' : 'Nữ'} · {profile.age} tuổi ·{' '}
                  {profile.heightCm}cm · {profile.weightKg}kg
                </dd>
              </div>
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <dt className="text-xs text-slate-500">Mục tiêu & Vận động</dt>
                <dd className="font-semibold text-[#14213D] dark:text-white mt-0.5">
                  {goalLabel} · {activityLabel}
                </dd>
              </div>
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <dt className="text-xs text-slate-500">Calo mục tiêu / TDEE</dt>
                <dd className="font-display text-xl font-bold tabular-nums text-[#FF4D3D] mt-0.5">
                  {profile.targetCalories} / {profile.tdee} kcal
                </dd>
              </div>
              <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3">
                <dt className="text-xs text-slate-500">Phân bổ Macro</dt>
                <dd className="font-display text-lg font-bold tabular-nums text-[#14213D] dark:text-white mt-0.5">
                  <span className="text-[#2F6BFF]">{profile.targetProtein}P</span> ·{' '}
                  <span className="text-[#FFA400]">{profile.targetCarbs}C</span> ·{' '}
                  <span className="text-[#19B37A]">{profile.targetFat}F</span>
                </dd>
              </div>
            </dl>
          </section>

          {/* Diet Preferences & Allergies */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
                Chế độ ăn & Dị ứng
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Thực đơn ngày và tuần tự động loại bỏ món không phù hợp và cảnh báo rõ ràng
              </p>
            </div>
            <DietAllergyPanel
              dietPreferences={profile.dietPreferences || []}
              allergies={profile.allergies || []}
              dislikedFoods={profile.dislikedFoods || []}
              compact
              onChange={onUpdateDietSettings}
            />
          </section>

          {/* Data Export & Delete */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
              Quyền riêng tư & Dữ liệu
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  exportAllDataAsJSON(
                    profile,
                    logsByDate,
                    plansByDate,
                    weeklyPlansByWeek,
                    bodyProgress,
                    reminderSettings
                  )
                }
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#14213D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-4 h-4 text-[#2F6BFF]" />
                Xuất JSON
              </button>
              <button
                type="button"
                onClick={() => exportLogsAsCSV(logsByDate)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#14213D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-4 h-4 text-[#19B37A]" />
                Xuất CSV (Excel)
              </button>
            </div>

            <div>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportBackup}
                className="hidden"
              />
              <button
                type="button"
                disabled={restoreLoading}
                onClick={() => backupInputRef.current?.click()}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <Upload className="w-4 h-4 text-[#2F6BFF]" />
                {restoreLoading
                  ? 'Đang khôi phục...'
                  : 'Khôi phục dữ liệu từ tệp sao lưu JSON'}
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              {!confirmDeleteOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  {user
                    ? 'Xóa tài khoản và toàn bộ dữ liệu'
                    : 'Xóa toàn bộ dữ liệu trên máy'}
                </button>
              ) : (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-4 space-y-3">
                  <p className="text-xs text-red-800 dark:text-red-200 font-medium">
                    Hành động này sẽ xóa vĩnh viễn toàn bộ nhật ký, thực đơn và thông số cá nhân của bạn và không thể hoàn tác. Bạn chắc chắn muốn tiếp tục?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="flex-1 min-h-[40px] rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      type="button"
                      disabled={deleteLoading}
                      onClick={handleConfirmDelete}
                      className="flex-1 min-h-[40px] rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {deleteLoading ? 'Đang xóa...' : 'Xác nhận xóa hết'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-[#14213D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <MessageSquarePlus className="w-4 h-4 text-[#FF4D3D]" />
                Góp ý &amp; Báo lỗi cho đội ngũ phát triển
              </button>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-[#2F6BFF]">
                <button
                  type="button"
                  onClick={() => setSourcesOpen(true)}
                  className="hover:underline underline-offset-2"
                >
                  Nguồn dinh dưỡng &amp; Công thức
                </button>
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="hover:underline underline-offset-2"
                >
                  Chính sách quyền riêng tư
                </button>
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="hover:underline underline-offset-2"
                >
                  Điều khoản sử dụng
                </button>
                <button
                  type="button"
                  onClick={openAnalyticsPreferences}
                  className="hover:underline underline-offset-2"
                >
                  Cài đặt Cookie &amp; Phân tích
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#19B37A]" />
              <span>
                Bếp Macro chỉ cung cấp thông tin dinh dưỡng mang tính tham khảo cho người tập luyện thể thao và ăn uống lành mạnh, không thay thế chẩn đoán hay lời khuyên y tế từ bác sĩ hoặc chuyên gia dinh dưỡng.
              </span>
            </div>
          </section>
        </div>
      </div>

      <LegalDocumentModal docId={legalDoc} onSelectDoc={setLegalDoc} />
      <NutritionSourcesModal
        open={sourcesOpen}
        onClose={() => setSourcesOpen(false)}
      />
      <FeedbackModal
        open={feedbackOpen}
        defaultEmail={user?.email || profile.email || ''}
        appMode={user ? 'account' : 'guest'}
        onClose={() => setFeedbackOpen(false)}
      />
    </div>
  );
};
