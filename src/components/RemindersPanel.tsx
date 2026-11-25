import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Droplets,
  Info,
  MessageSquare,
  Send,
} from 'lucide-react';
import { ReminderSettings, UserProfile } from '../types/nutrition';
import { PushPermissionState } from '../hooks/useReminders';
import {
  previewZaloZnsWebhook,
  ZaloZnsPreviewResponse,
} from '../services/zaloZnsAdapter';

interface RemindersPanelProps {
  profile: UserProfile;
  settings: ReminderSettings;
  pushPermission: PushPermissionState;
  onUpdateSettings: (next: ReminderSettings) => void;
  onRequestPushPermission: () => Promise<PushPermissionState>;
  onSendTestNotification: () => Promise<boolean>;
}

export const RemindersPanel: React.FC<RemindersPanelProps> = ({
  profile,
  settings,
  pushPermission,
  onUpdateSettings,
  onRequestPushPermission,
  onSendTestNotification,
}) => {
  const [zaloPreview, setZaloPreview] = useState<ZaloZnsPreviewResponse | null>(
    null
  );
  const [zaloLoading, setZaloLoading] = useState(false);

  const handleToggleMasterPush = async () => {
    if (!settings.pushEnabled && pushPermission !== 'granted') {
      const result = await onRequestPushPermission();
      if (result !== 'granted') {
        return;
      }
    }
    onUpdateSettings({
      ...settings,
      pushEnabled: !settings.pushEnabled,
    });
  };

  const handleToggleItem = (id: string) => {
    onUpdateSettings({
      ...settings,
      items: settings.items.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      ),
    });
  };

  const handleTimeChange = (id: string, time: string) => {
    onUpdateSettings({
      ...settings,
      items: settings.items.map((item) =>
        item.id === id ? { ...item, time } : item
      ),
    });
  };

  const handleCheckZaloPreview = async () => {
    setZaloLoading(true);
    try {
      const res = await previewZaloZnsWebhook(
        profile.displayName,
        profile.targetCalories,
        settings
      );
      setZaloPreview(res);
    } finally {
      setZaloLoading(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#FF4D3D]" />
            <h2 className="font-display text-2xl font-bold text-[#14213D] dark:text-white">
              Nhắc nhở thông minh (Web Push & Zalo OA)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tùy chỉnh giờ nhắc ăn uống, uống nước, cân nặng và tập luyện mỗi ngày
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleToggleMasterPush()}
          className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            settings.pushEnabled && pushPermission === 'granted'
              ? 'bg-[#19B37A] text-white'
              : 'bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D]'
          }`}
        >
          {settings.pushEnabled && pushPermission === 'granted' ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              Đang bật Web Push
            </>
          ) : (
            <>
              <BellOff className="w-4 h-4" />
              Bật thông báo Web Push
            </>
          )}
        </button>
      </div>

      {/* Browser Permission Guidance */}
      <div className="rounded-xl bg-[#F3F5F9] dark:bg-slate-800/80 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="text-slate-600 dark:text-slate-300">
          Trạng thái quyền trình duyệt:{' '}
          <strong className="text-[#14213D] dark:text-white">
            {pushPermission === 'granted'
              ? 'Đã cấp quyền'
              : pushPermission === 'denied'
              ? 'Đang bị chặn (hãy mở khóa trong cài đặt trình duyệt)'
              : pushPermission === 'unsupported'
              ? 'Trình duyệt không hỗ trợ Notification API'
              : 'Chưa cấp quyền'}
          </strong>
        </div>
        <button
          type="button"
          onClick={() => void onSendTestNotification()}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold text-[#2F6BFF] hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Send className="w-3.5 h-3.5" />
          Gửi thông báo thử
        </button>
      </div>

      {/* Meal, Weigh-in & Workout Schedule */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {settings.items.map((item) => (
          <div
            key={item.id}
            className="py-3 flex items-center justify-between gap-3"
          >
            <label className="flex items-center gap-3 cursor-pointer min-w-0">
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={() => handleToggleItem(item.id)}
                className="h-4 w-4 rounded accent-[#FF4D3D]"
              />
              <span className="text-sm font-semibold text-[#14213D] dark:text-white truncate">
                {item.label}
              </span>
            </label>

            <input
              type="time"
              value={item.time}
              disabled={!item.enabled}
              onChange={(e) => handleTimeChange(item.id, e.target.value)}
              aria-label={`Giờ nhắc ${item.label}`}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-3 text-sm font-bold tabular-nums text-[#14213D] dark:text-white disabled:opacity-45"
            />
          </div>
        ))}
      </div>

      {/* Periodic Water Reminder Config */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#14213D] dark:text-white">
          <Droplets className="w-4 h-4 text-[#2F6BFF]" />
          Lịch nhắc uống nước định kỳ
        </div>
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Từ giờ</label>
            <select
              value={settings.waterStartHour}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  waterStartHour: Number(e.target.value),
                })
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-semibold"
            >
              {[6, 7, 8, 9, 10].map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Đến giờ</label>
            <select
              value={settings.waterEndHour}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  waterEndHour: Number(e.target.value),
                })
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-semibold"
            >
              {[18, 19, 20, 21, 22].map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Lặp mỗi</label>
            <select
              value={settings.waterIntervalHours}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  waterIntervalHours: Number(e.target.value),
                })
              }
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F3F5F9] dark:bg-slate-800 px-2.5 font-semibold"
            >
              {[1, 2, 3, 4].map((h) => (
                <option key={h} value={h}>
                  {h} giờ
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Zalo OA / ZNS Future Extension Architecture */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F3F5F9]/70 dark:bg-slate-800/40 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#2F6BFF]" />
            <div>
              <h3 className="text-sm font-bold text-[#14213D] dark:text-white">
                Tích hợp Zalo OA / ZNS (Sẵn sàng mở rộng)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Yêu cầu tài khoản Zalo Official Account đã xác thực & mẫu ZNS được duyệt
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.zaloOaEnabled}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  zaloOaEnabled: e.target.checked,
                })
              }
              className="h-4 w-4 rounded accent-[#2F6BFF]"
            />
            Bật chờ Zalo
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="tel"
            maxLength={20}
            value={settings.zaloPhone || ''}
            onChange={(e) =>
              onUpdateSettings({ ...settings, zaloPhone: e.target.value })
            }
            placeholder="Số điện thoại nhận ZNS (vd: 8490xxxxxxx)"
            className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-[#14213D] dark:text-white"
          />
          <button
            type="button"
            disabled={zaloLoading}
            onClick={() => void handleCheckZaloPreview()}
            className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-xs font-semibold text-[#14213D] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {zaloLoading ? 'Đang kiểm tra...' : 'Kiểm tra cấu trúc payload Zalo ZNS'}
          </button>
        </div>

        <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#2F6BFF]" />
          <span>
            Để gửi tin nhắn ZNS khi trình duyệt đóng, hệ thống cần tài khoản{' '}
            <strong>Zalo Official Account (Zalo OA)</strong> đã xác thực doanh nghiệp,{' '}
            <code>ZALO_OA_ACCESS_TOKEN</code> trên máy chủ và Template ID đã duyệt (chi tiết cấu hình trong tài liệu{' '}
            <code>docs/ZALO_OA_INTEGRATION.md</code>).
          </span>
        </div>

        {zaloPreview && (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 space-y-2 text-[11px]">
            <div className="font-semibold text-[#14213D] dark:text-white">
              {zaloPreview.requirementNote}
            </div>
            <pre className="overflow-x-auto text-[10px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-2 rounded-lg">
              {JSON.stringify(zaloPreview.samplePayload, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
};
