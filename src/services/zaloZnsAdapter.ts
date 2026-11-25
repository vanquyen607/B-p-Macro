import { ReminderItem, ReminderSettings } from '../types/nutrition';

/**
 * Zalo OA / ZNS Integration Adapter (Architecture Stub for Future Rollout)
 *
 * Yêu cầu bắt buộc khi kích hoạt gửi thông báo thực tế qua Zalo:
 * 1. Đăng ký và xác thực tài khoản Zalo Official Account (Zalo OA).
 * 2. Tạo ứng dụng trên Zalo Developers để lấy App ID, App Secret và cấp quyền OA Access Token.
 * 3. Đăng ký mẫu tin nhắn ZNS (Template ID) được Zalo phê duyệt cho nhắc bữa ăn, uống nước, cân nặng, tập luyện.
 * 4. Thiết lập Cloud Function / Cron Job phía server gọi POST https://business.openapi.zalo.me/message/template.
 */

export interface ZaloZnsTemplatePayload {
  phone: string;
  template_id: string;
  template_data: {
    customer_name: string;
    reminder_type: string;
    scheduled_time: string;
    target_calories: number;
    message_note: string;
  };
  tracking_id: string;
}

export interface ZaloZnsPreviewResponse {
  configured: boolean;
  requiresZaloOA: boolean;
  requirementNote: string;
  samplePayload: ZaloZnsTemplatePayload;
}

export function buildZaloZnsSamplePayload(
  displayName: string,
  targetCalories: number,
  settings: ReminderSettings,
  item?: ReminderItem
): ZaloZnsTemplatePayload {
  const sampleItem =
    item || settings.items.find((i) => i.enabled) || settings.items[0];
  return {
    phone: settings.zaloPhone?.trim() || '849xxxxxxxx',
    template_id: 'ZNS_BEP_MACRO_REMINDER_TEMPLATE_ID',
    template_data: {
      customer_name: displayName || 'Bạn tập',
      reminder_type: sampleItem?.label || 'Nhắc nhở dinh dưỡng',
      scheduled_time: sampleItem?.time || '12:00',
      target_calories: targetCalories,
      message_note:
        'Mở Bếp Macro để ghi nhanh bữa ăn, nước uống hoặc buổi tập hôm nay.',
    },
    tracking_id: `bepmacro_${Date.now()}`,
  };
}

export async function previewZaloZnsWebhook(
  displayName: string,
  targetCalories: number,
  settings: ReminderSettings
): Promise<ZaloZnsPreviewResponse> {
  const payload = buildZaloZnsSamplePayload(displayName, targetCalories, settings);
  const res = await fetch('/api/reminders/zalo-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zaloPhone: settings.zaloPhone || '',
      zaloUserId: settings.zaloUserId || '',
      samplePayload: payload,
    }),
  });
  return (await res.json()) as ZaloZnsPreviewResponse;
}
