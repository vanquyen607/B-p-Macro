import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BellRing,
  Bot,
  CheckCircle2,
  Megaphone,
  Plus,
  Power,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  deleteAdminAnnouncement,
  fetchAdminAIConfig,
  fetchAdminAnnouncements,
  saveAdminAnnouncement,
  updateAdminAIConfig,
} from '../../services/adminApi';
import { syncPublicConfig } from '../../services/publicConfig';
import { AIRuntimeConfig, SystemAnnouncement } from '../../types/nutrition';

interface AdminSettingsTabProps {
  user: User;
  role: 'admin' | 'editor';
}

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  user,
  role,
}) => {
  const isFullAdmin = role === 'admin';

  const [aiConfig, setAiConfig] = useState<AIRuntimeConfig | null>(null);
  const [announcements, setAnnouncements] = useState<SystemAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingAi, setSavingAi] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  // New / Edit Announcement form
  const [editingBannerId, setEditingBannerId] = useState<string | undefined>(
    undefined
  );
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerTone, setBannerTone] =
    useState<SystemAnnouncement['tone']>('info');
  const [bannerTarget, setBannerTarget] =
    useState<SystemAnnouncement['target']>('all');
  const [bannerEnabled, setBannerEnabled] = useState(true);
  const [bannerCtaLabel, setBannerCtaLabel] = useState('');
  const [bannerCtaUrl, setBannerCtaUrl] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [aiRes, annRes] = await Promise.all([
        fetchAdminAIConfig(user),
        fetchAdminAnnouncements(user),
      ]);
      setAiConfig(aiRes.config);
      setAnnouncements(annRes.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải cấu hình hệ thống.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showSuccess = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const handleSaveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiConfig || !isFullAdmin) return;
    setSavingAi(true);
    setError('');
    try {
      const res = await updateAdminAIConfig(user, aiConfig);
      setAiConfig(res.config);
      await syncPublicConfig();
      showSuccess('Đã lưu cấu hình AI & hạn mức gọi Gemini.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể cập nhật cấu hình AI.'
      );
    } finally {
      setSavingAi(false);
    }
  };

  const resetBannerForm = () => {
    setEditingBannerId(undefined);
    setBannerTitle('');
    setBannerMessage('');
    setBannerTone('info');
    setBannerTarget('all');
    setBannerEnabled(true);
    setBannerCtaLabel('');
    setBannerCtaUrl('');
  };

  const handleStartEditBanner = (ann: SystemAnnouncement) => {
    setEditingBannerId(ann.id);
    setBannerTitle(ann.title);
    setBannerMessage(ann.message);
    setBannerTone(ann.tone);
    setBannerTarget(ann.target);
    setBannerEnabled(ann.enabled);
    setBannerCtaLabel(ann.ctaLabel || '');
    setBannerCtaUrl(ann.ctaUrl || '');
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBanner(true);
    setError('');
    try {
      const res = await saveAdminAnnouncement(user, {
        ...(editingBannerId ? { id: editingBannerId } : {}),
        title: bannerTitle,
        message: bannerMessage,
        tone: bannerTone,
        target: bannerTarget,
        enabled: bannerEnabled,
        ctaLabel: bannerCtaLabel || undefined,
        ctaUrl: bannerCtaUrl || undefined,
      });
      setAnnouncements(res.items);
      resetBannerForm();
      await syncPublicConfig();
      showSuccess('Đã lưu thông báo hệ thống.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu thông báo.'
      );
    } finally {
      setSavingBanner(false);
    }
  };

  const handleToggleBanner = async (ann: SystemAnnouncement) => {
    setError('');
    try {
      const res = await saveAdminAnnouncement(user, {
        ...ann,
        enabled: !ann.enabled,
      });
      setAnnouncements(res.items);
      await syncPublicConfig();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể đổi trạng thái banner.'
      );
    }
  };

  const handleDeleteBanner = async (id: string) => {
    setError('');
    try {
      const res = await deleteAdminAnnouncement(user, id);
      setAnnouncements(res.items);
      if (editingBannerId === id) resetBannerForm();
      await syncPublicConfig();
      showSuccess('Đã xóa banner thông báo.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể xóa thông báo.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
            Kiểm soát chi phí AI &amp; Thông báo hệ thống
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Điều chỉnh hạn mức gọi Gemini, bật/tắt AI khẩn cấp và phát banner thông báo toàn hệ thống không cần khởi động lại máy chủ
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Section 1: AI Cost Control & Kill Switch */}
      {aiConfig && (
        <form
          onSubmit={handleSaveAiConfig}
          className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-start gap-3">
              <Bot className="w-5 h-5 text-[#2F6BFF] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white">
                  Công tắc tổng AI (Kill Switch) &amp; Hạn mức hàng ngày
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Khi tắt công tắc, mọi yêu cầu nhận diện ảnh &amp; tra cứu AI trả về HTTP 503 ngay lập tức, không tốn token Gemini và không trừ lượt của người dùng.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!isFullAdmin}
              onClick={() =>
                setAiConfig((prev) =>
                  prev ? { ...prev, aiEnabled: !prev.aiEnabled } : prev
                )
              }
              className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-4 text-xs font-bold transition-colors disabled:opacity-60 ${
                aiConfig.aiEnabled
                  ? 'bg-[#19B37A] text-white'
                  : 'bg-[#FF4D3D] text-white'
              }`}
            >
              <Power className="w-4 h-4" />
              {aiConfig.aiEnabled ? 'AI đang BẬT' : 'AI đang TẮT (Bảo trì)'}
            </button>
          </div>

          {!isFullAdmin && (
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                Tài khoản Editor chỉ xem cấu hình AI. Chỉ Admin toàn quyền mới có thể thay đổi công tắc AI và hạn mức.
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Thông báo hiển thị khi AI tạm tắt
            </label>
            <textarea
              rows={2}
              maxLength={260}
              disabled={!isFullAdmin}
              value={aiConfig.aiDisabledMessage}
              onChange={(e) =>
                setAiConfig({ ...aiConfig, aiDisabledMessage: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3.5 py-2 text-xs text-[#14213D] dark:text-white disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2 rounded-lg bg-[#F3F5F9] dark:bg-slate-800/60 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Lượt AI / ngày (Đã đăng nhập)</span>
                <span className="font-display text-lg font-bold tabular-nums text-[#2F6BFF]">
                  {aiConfig.dailyLimitAccount} lượt
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                disabled={!isFullAdmin}
                value={aiConfig.dailyLimitAccount}
                onChange={(e) =>
                  setAiConfig({
                    ...aiConfig,
                    dailyLimitAccount: Number(e.target.value),
                  })
                }
                className="w-full accent-[#2F6BFF]"
              />
              <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                <span>1</span>
                <span>Mặc định: 10</span>
                <span>100</span>
              </div>
            </div>

            <div className="space-y-2 rounded-lg bg-[#F3F5F9] dark:bg-slate-800/60 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Lượt AI / ngày (Dùng thử chưa đăng ký)</span>
                <span className="font-display text-lg font-bold tabular-nums text-[#FF4D3D]">
                  {aiConfig.dailyLimitGuest} lượt
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                disabled={!isFullAdmin}
                value={aiConfig.dailyLimitGuest}
                onChange={(e) =>
                  setAiConfig({
                    ...aiConfig,
                    dailyLimitGuest: Number(e.target.value),
                  })
                }
                className="w-full accent-[#FF4D3D]"
              />
              <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                <span>0 (Chặn khách)</span>
                <span>Mặc định: 3</span>
                <span>50</span>
              </div>
            </div>

            <div className="space-y-2 rounded-lg bg-[#F3F5F9] dark:bg-slate-800/60 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Giãn cách tối thiểu giữa 2 lần gọi</span>
                <span className="font-display text-lg font-bold tabular-nums">
                  {(aiConfig.minCooldownMs / 1000).toFixed(1)} giây
                </span>
              </div>
              <input
                type="range"
                min={1000}
                max={15000}
                step={500}
                disabled={!isFullAdmin}
                value={aiConfig.minCooldownMs}
                onChange={(e) =>
                  setAiConfig({
                    ...aiConfig,
                    minCooldownMs: Number(e.target.value),
                  })
                }
                className="w-full accent-[#14213D]"
              />
            </div>

            <div className="space-y-2 rounded-lg bg-[#F3F5F9] dark:bg-slate-800/60 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Giới hạn dồn (Burst / phút)</span>
                <span className="font-display text-lg font-bold tabular-nums">
                  {aiConfig.burstMaxRequests} lượt/phút
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={30}
                disabled={!isFullAdmin}
                value={aiConfig.burstMaxRequests}
                onChange={(e) =>
                  setAiConfig({
                    ...aiConfig,
                    burstMaxRequests: Number(e.target.value),
                  })
                }
                className="w-full accent-[#14213D]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500">
              {aiConfig.updatedAt
                ? `Cập nhật gần nhất: ${new Date(aiConfig.updatedAt).toLocaleString('vi-VN')} bởi ${aiConfig.updatedByEmail || 'Admin'}`
                : 'Đang dùng thông số khởi tạo ban đầu.'}
            </span>
            {isFullAdmin && (
              <button
                type="submit"
                disabled={savingAi}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 text-xs font-bold hover:opacity-90 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingAi ? 'Đang lưu...' : 'Áp dụng cấu hình AI'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Section 2: System Announcements / Banners */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSaveBanner}
          className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#FF4D3D]" />
              {editingBannerId ? 'Sửa thông báo hệ thống' : 'Tạo banner thông báo mới'}
            </h3>
            {editingBannerId && (
              <button
                type="button"
                onClick={resetBannerForm}
                className="text-xs font-semibold text-slate-500 hover:underline"
              >
                Hủy sửa
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Tiêu đề ngắn
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={bannerTitle}
              onChange={(e) => setBannerTitle(e.target.value)}
              placeholder="Ví dụ: Cập nhật thư viện món Tết"
              className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Nội dung thông báo
            </label>
            <textarea
              rows={3}
              required
              minLength={4}
              maxLength={320}
              value={bannerMessage}
              onChange={(e) => setBannerMessage(e.target.value)}
              placeholder="Nội dung súc tích hiển thị trên thanh thông báo..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Màu sắc / Mức độ
              </label>
              <select
                value={bannerTone}
                onChange={(e) =>
                  setBannerTone(e.target.value as SystemAnnouncement['tone'])
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 text-xs"
              >
                <option value="info">Thông tin (Xanh dương)</option>
                <option value="success">Tích cực (Xanh lá)</option>
                <option value="warning">Cảnh báo / Bảo trì (Vàng)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Phạm vi hiển thị
              </label>
              <select
                value={bannerTarget}
                onChange={(e) =>
                  setBannerTarget(
                    e.target.value as SystemAnnouncement['target']
                  )
                }
                className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 text-xs"
              >
                <option value="all">Cả Landing &amp; Ứng dụng</option>
                <option value="landing">Chỉ Trang chủ Landing</option>
                <option value="app">Chỉ bên trong App</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Chữ nút liên kết (tùy chọn)
              </label>
              <input
                type="text"
                maxLength={40}
                value={bannerCtaLabel}
                onChange={(e) => setBannerCtaLabel(e.target.value)}
                placeholder="Xem chi tiết"
                className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Đường dẫn / URL (tùy chọn)
              </label>
              <input
                type="text"
                maxLength={300}
                value={bannerCtaUrl}
                onChange={(e) => setBannerCtaUrl(e.target.value)}
                placeholder="/sources hoặc https://..."
                className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={bannerEnabled}
              onChange={(e) => setBannerEnabled(e.target.checked)}
              className="rounded accent-[#2F6BFF]"
            />
            Kích hoạt hiển thị ngay sau khi lưu
          </label>

          <button
            type="submit"
            disabled={savingBanner}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF4D3D] hover:bg-[#e84233] text-white text-xs font-bold disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {savingBanner
              ? 'Đang lưu...'
              : editingBannerId
              ? 'Cập nhật banner'
              : 'Đăng banner thông báo'}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#14213D] dark:text-white flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#2F6BFF]" />
              Danh sách banner hiện có ({announcements.length})
            </h3>
          </div>

          {announcements.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Chưa có banner thông báo nào. Tạo banner ở khung bên cạnh khi cần thông báo bảo trì hoặc ra mắt tính năng mới.
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#14213D] dark:text-white">
                          {ann.title}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            ann.enabled ? 'text-[#16A34A]' : 'text-slate-400'
                          }`}
                        >
                          {ann.enabled ? 'Đang bật' : 'Đang tắt'}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          · {ann.target === 'all' ? 'Tất cả' : ann.target} · {ann.tone}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                        {ann.message}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleBanner(ann)}
                        className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {ann.enabled ? 'Tắt' : 'Bật'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEditBanner(ann)}
                        className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBanner(ann.id)}
                        aria-label={`Xóa banner ${ann.title}`}
                        className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
