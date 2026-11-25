import { useCallback, useEffect, useRef, useState } from 'react';
import { ReminderSettings } from '../types/nutrition';

export type PushPermissionState = NotificationPermission | 'unsupported';

async function dispatchBrowserNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `bepmacro_${title}`,
        });
        return;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // Ignore in restricted iframe environments
  }
}

export function useReminders(
  settings: ReminderSettings,
  displayName: string,
  onFallbackToast?: (msg: string) => void
) {
  const [permission, setPermission] = useState<PushPermissionState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  const lastTriggeredKeyRef = useRef<string>('');

  const requestPushPermission = useCallback(async (): Promise<PushPermissionState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result;
    } catch {
      return permission;
    }
  }, [permission]);

  const sendTestNotification = useCallback(async () => {
    if (permission !== 'granted') {
      const nextPerm = await requestPushPermission();
      if (nextPerm !== 'granted') {
        onFallbackToast?.(
          'Trình duyệt chưa cấp quyền thông báo. Vui lòng bật quyền thông báo trong cài đặt trình duyệt.'
        );
        return false;
      }
    }
    await dispatchBrowserNotification(
      'Bếp Macro · Thông báo thử',
      `Chào ${displayName || 'bạn'}, hệ thống nhắc giờ ăn, uống nước và tập luyện đã sẵn sàng!`
    );
    onFallbackToast?.('Đã gửi thông báo thử!');
    return true;
  }, [permission, requestPushPermission, displayName, onFallbackToast]);

  useEffect(() => {
    if (!settings.pushEnabled || permission !== 'granted') {
      return;
    }

    const checkSchedule = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;
      const dayTag = now.toISOString().slice(0, 10);

      // Check fixed meal, weigh-in, and workout reminders
      for (const item of settings.items) {
        if (!item.enabled || item.time !== hhmm) continue;
        const triggerKey = `${dayTag}_${hhmm}_${item.id}`;
        if (lastTriggeredKeyRef.current === triggerKey) continue;
        lastTriggeredKeyRef.current = triggerKey;

        const bodyMap: Record<string, string> = {
          breakfast: 'Đã đến giờ bữa sáng! Mở Bếp Macro để ghi lại macro buổi sáng.',
          lunch: 'Đến giờ bữa trưa nạp đạm & năng lượng. Kiểm tra thực đơn hôm nay nhé!',
          snack: 'Giờ bữa phụ chiều: bổ sung đạm nhẹ trước hoặc sau tập.',
          dinner: 'Đã đến giờ bữa tối. Ghi nhật ký để giữ chuỗi liên tiếp nhé!',
          weighIn: 'Nhớ cân nặng buổi sáng khi bụng đói để biểu đồ tiến độ chính xác nhất.',
          workout: 'Đến giờ tập luyện rồi! Đừng quên ghi buổi tập theo chỉ số MET.',
        };
        void dispatchBrowserNotification(
          `Bếp Macro · Nhắc ${item.label}`,
          bodyMap[item.type] || `Đã đến giờ ${item.label}.`
        );
      }

      // Check periodic water reminders (minute == 00 on interval hours)
      const waterItem = settings.items.find((i) => i.type === 'water');
      const waterActive = waterItem ? waterItem.enabled : true;
      const hour = now.getHours();
      const minute = now.getMinutes();
      if (
        waterActive &&
        minute === 0 &&
        hour >= settings.waterStartHour &&
        hour <= settings.waterEndHour &&
        (hour - settings.waterStartHour) % Math.max(1, settings.waterIntervalHours) === 0
      ) {
        const waterKey = `${dayTag}_${hhmm}_water`;
        if (lastTriggeredKeyRef.current !== waterKey) {
          lastTriggeredKeyRef.current = waterKey;
          void dispatchBrowserNotification(
            'Bếp Macro · Nhắc uống nước',
            'Uống ngay 1 ly nước (250ml) và bấm +250ml trên bảng điều khiển Hôm nay nhé!'
          );
        }
      }
    };

    const timer = window.setInterval(checkSchedule, 25000);
    return () => window.clearInterval(timer);
  }, [settings, permission]);

  return {
    permission,
    requestPushPermission,
    sendTestNotification,
  };
}
