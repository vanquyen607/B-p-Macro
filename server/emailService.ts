import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const OUTBOX_FILE = path.join(DATA_DIR, 'email-outbox.json');
const WELCOME_SENT_FILE = path.join(DATA_DIR, 'welcome-sent.json');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.json');

export type FeedbackCategory = 'bug' | 'feature' | 'food_data' | 'other';
export type FeedbackStatus = 'new' | 'in_progress' | 'done';

export interface FeedbackRecord {
  id: string;
  actorKey: string;
  category: FeedbackCategory;
  title: string;
  message: string;
  contactEmail?: string;
  status?: FeedbackStatus;
  assigneeEmail?: string;
  internalNotes?: string;
  repliedAt?: string;
  replySummary?: string;
  diagnostics?: {
    route?: string;
    viewport?: string;
    userAgent?: string;
    appMode?: string;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface EmailSendResult {
  delivered: boolean;
  mode: 'resend' | 'outbox-preview';
  id: string;
}

interface OutboxItem {
  id: string;
  type:
    | 'welcome'
    | 'feedback_admin'
    | 'feedback_receipt'
    | 'feedback_reply'
    | 'weekly_summary';
  to: string;
  subject: string;
  text: string;
  html: string;
  createdAt: string;
  mode: 'resend' | 'outbox-preview';
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  try {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Không thể ghi tệp dữ liệu:', filePath, err);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAppBaseUrl(): string {
  const raw = (process.env.APP_URL || '').trim();
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString().replace(/\/+$/, '');
      }
    } catch {
      // fallback below
    }
  }
  return 'https://bepmacro.app';
}

async function dispatchEmail(params: {
  type: OutboxItem['type'];
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from =
    (process.env.EMAIL_FROM || '').trim() || 'Bếp Macro <onboarding@resend.dev>';
  const id = `em_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

  let delivered = false;
  let mode: 'resend' | 'outbox-preview' = 'outbox-preview';

  if (apiKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (resp.ok) {
        delivered = true;
        mode = 'resend';
      } else {
        const errBody = await resp.text().catch(() => '');
        console.warn('Resend API trả về lỗi, lưu bản nháp vào outbox:', resp.status, errBody);
      }
    } catch (err) {
      console.warn('Không thể kết nối Resend API, lưu bản nháp vào outbox:', err);
    }
  }

  const outbox = readJsonFile<OutboxItem[]>(OUTBOX_FILE, []);
  outbox.unshift({
    id,
    type: params.type,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
    createdAt: new Date().toISOString(),
    mode,
  });
  writeJsonFile(OUTBOX_FILE, outbox.slice(0, 100));

  return { delivered, mode, id };
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  const baseUrl = getAppBaseUrl();
  return `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F3F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#14213D;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
    <div style="background:#14213D;color:#FFFFFF;padding:20px 24px;">
      <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;">Bếp Macro</div>
      <div style="font-size:13px;color:#CBD5E1;margin-top:4px;">${escapeHtml(title)}</div>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.65;color:#334155;">
      ${bodyHtml}
    </div>
    <div style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
      <p style="margin:0 0 6px 0;">Bếp Macro — Thực đơn món Việt &amp; Nhật ký dinh dưỡng thể thao.</p>
      <p style="margin:0;">Thông tin chỉ mang tính tham khảo, không thay thế tư vấn bác sĩ. <a href="${escapeHtml(baseUrl)}/sources" style="color:#2F6BFF;">Xem nguồn dữ liệu &amp; công thức</a></p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendWelcomeEmailOnce(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<{ alreadySent: boolean; result?: EmailSendResult }> {
  const sentMap = readJsonFile<Record<string, string>>(WELCOME_SENT_FILE, {});
  if (sentMap[params.uid]) {
    return { alreadySent: true };
  }

  const safeName = params.displayName.trim() || 'bạn';
  const baseUrl = getAppBaseUrl();
  const subject = 'Chào mừng bạn đến với Bếp Macro!';
  const html = wrapEmailLayout(
    'Tài khoản của bạn đã sẵn sàng đồng bộ',
    `
      <p style="margin-top:0;">Xin chào <strong>${escapeHtml(safeName)}</strong>,</p>
      <p>Email của bạn đã được xác minh thành công! Từ giờ thực đơn món Việt, nhật ký macro, cân nặng và tiến độ tập luyện sẽ tự động đồng bộ an toàn giữa điện thoại và máy tính.</p>
      <div style="background:#F3F5F9;border-radius:12px;padding:16px;margin:16px 0;">
        <div style="font-weight:700;color:#14213D;margin-bottom:8px;">3 bước nhanh để bắt đầu hôm nay:</div>
        <ol style="margin:0;padding-left:18px;">
          <li>Kiểm tra mục tiêu Calo &amp; Đạm/Tinh bột/Chất béo tại tab <strong>Hôm nay</strong>.</li>
          <li>Mở tab <strong>Thực đơn</strong> để hoán đổi món Việt hợp khẩu vị hoặc xem danh sách đi chợ.</li>
          <li>Dùng <strong>Thêm món</strong> để ghi nhanh bữa ăn từ thư viện, mã vạch hoặc chụp ảnh AI.</li>
        </ol>
      </div>
      <p style="margin:20px 0;">
        <a href="${escapeHtml(baseUrl)}/app" style="display:inline-block;background:#FF4D3D;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px;">Mở Bếp Macro ngay</a>
      </p>
      <p style="font-size:12px;color:#64748B;margin-bottom:0;">Bạn có thể xuất toàn bộ dữ liệu (JSON/CSV) hoặc xóa tài khoản bất cứ lúc nào trong mục Cá nhân.</p>
    `
  );
  const text = `Xin chào ${safeName},\n\nEmail của bạn đã được xác minh thành công trên Bếp Macro.\nTruy cập ngay: ${baseUrl}/app\n\n3 bước nhanh:\n1. Kiểm tra mục tiêu Calo & Macro ở tab Hôm nay.\n2. Tùy chỉnh thực đơn món Việt ở tab Thực đơn.\n3. Ghi bữa ăn tại tab Thêm món.\n\nThông tin chỉ mang tính tham khảo.`;

  const result = await dispatchEmail({
    type: 'welcome',
    to: params.email,
    subject,
    html,
    text,
  });

  sentMap[params.uid] = new Date().toISOString();
  writeJsonFile(WELCOME_SENT_FILE, sentMap);

  return { alreadySent: false, result };
}

export function saveFeedbackRecord(record: Omit<FeedbackRecord, 'id' | 'createdAt'>): FeedbackRecord {
  const now = new Date().toISOString();
  const fullRecord: FeedbackRecord = {
    ...record,
    status: record.status || 'new',
    id: `fb_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`,
    createdAt: now,
    updatedAt: now,
  };
  const existing = readJsonFile<FeedbackRecord[]>(FEEDBACK_FILE, []);
  existing.unshift(fullRecord);
  writeJsonFile(FEEDBACK_FILE, existing.slice(0, 500));
  return fullRecord;
}

export function listFeedbackRecords(): FeedbackRecord[] {
  const existing = readJsonFile<FeedbackRecord[]>(FEEDBACK_FILE, []);
  return existing.map((item) => ({
    ...item,
    status: item.status || 'new',
  }));
}

export function updateFeedbackRecord(
  id: string,
  patch: {
    status?: FeedbackStatus;
    assigneeEmail?: string;
    internalNotes?: string;
  }
): FeedbackRecord | null {
  const existing = readJsonFile<FeedbackRecord[]>(FEEDBACK_FILE, []);
  const idx = existing.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const current = existing[idx];
  const updated: FeedbackRecord = {
    ...current,
    status: patch.status ?? current.status ?? 'new',
    assigneeEmail:
      patch.assigneeEmail !== undefined
        ? patch.assigneeEmail.trim().slice(0, 150)
        : current.assigneeEmail,
    internalNotes:
      patch.internalNotes !== undefined
        ? patch.internalNotes.trim().slice(0, 1000)
        : current.internalNotes,
    updatedAt: new Date().toISOString(),
  };
  existing[idx] = updated;
  writeJsonFile(FEEDBACK_FILE, existing);
  return updated;
}

export async function sendFeedbackReplyEmail(params: {
  id: string;
  replyMessage: string;
  adminEmail: string;
}): Promise<{ record: FeedbackRecord; emailResult: EmailSendResult } | null> {
  const existing = readJsonFile<FeedbackRecord[]>(FEEDBACK_FILE, []);
  const idx = existing.findIndex((f) => f.id === params.id);
  if (idx === -1) return null;
  const target = existing[idx];
  if (!target.contactEmail) {
    throw new Error('Góp ý này không có địa chỉ email liên hệ từ người dùng.');
  }

  const cleanReply = params.replyMessage.trim().slice(0, 2000);
  const html = wrapEmailLayout(
    `Phản hồi góp ý: ${target.title}`,
    `
      <p style="margin-top:0;">Xin chào,</p>
      <p>Đội ngũ <strong>Bếp Macro</strong> xin phản hồi về góp ý của bạn (mã <strong>${escapeHtml(
        target.id
      )}</strong>):</p>
      <div style="background:#F3F5F9;border-left:4px solid #2F6BFF;border-radius:8px;padding:14px;white-space:pre-wrap;margin:14px 0;">${escapeHtml(
        cleanReply
      )}</div>
      <p style="font-size:12px;color:#64748B;">Nội dung góp ý gốc của bạn: &ldquo;${escapeHtml(
        target.title
      )}&rdquo;</p>
    `
  );
  const text = `Phản hồi từ Bếp Macro cho góp ý "${target.title}" (${target.id}):\n\n${cleanReply}`;

  const emailResult = await dispatchEmail({
    type: 'feedback_reply',
    to: target.contactEmail,
    subject: `[Bếp Macro] Phản hồi góp ý: ${target.title}`,
    html,
    text,
  });

  const now = new Date().toISOString();
  const updated: FeedbackRecord = {
    ...target,
    status: 'done',
    assigneeEmail: target.assigneeEmail || params.adminEmail,
    repliedAt: now,
    replySummary: cleanReply.slice(0, 300),
    updatedAt: now,
  };
  existing[idx] = updated;
  writeJsonFile(FEEDBACK_FILE, existing);

  return { record: updated, emailResult };
}

export function deleteFeedbackByActorKey(actorKey: string): number {
  const existing = readJsonFile<FeedbackRecord[]>(FEEDBACK_FILE, []);
  const filtered = existing.filter((f) => f.actorKey !== actorKey);
  const removed = existing.length - filtered.length;
  if (removed > 0) {
    writeJsonFile(FEEDBACK_FILE, filtered);
  }
  return removed;
}

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: 'Báo lỗi kỹ thuật',
  feature: 'Đề xuất tính năng',
  food_data: 'Số liệu dinh dưỡng món ăn',
  other: 'Góp ý khác',
};

export async function sendFeedbackEmails(record: FeedbackRecord): Promise<{
  adminResult?: EmailSendResult;
  receiptResult?: EmailSendResult;
}> {
  const categoryLabel = CATEGORY_LABELS[record.category] || record.category;
  const adminEmail = (process.env.ADMIN_FEEDBACK_EMAIL || '').trim();
  let adminResult: EmailSendResult | undefined;
  let receiptResult: EmailSendResult | undefined;

  if (adminEmail || !process.env.RESEND_API_KEY) {
    const targetAdmin = adminEmail || 'admin-outbox@bepmacro.local';
    const html = wrapEmailLayout(
      `Góp ý mới: ${categoryLabel}`,
      `
        <p style="margin-top:0;"><strong>Mã phản hồi:</strong> ${escapeHtml(record.id)}</p>
        <p><strong>Phân loại:</strong> ${escapeHtml(categoryLabel)}</p>
        <p><strong>Tiêu đề:</strong> ${escapeHtml(record.title)}</p>
        <div style="background:#F3F5F9;border-radius:10px;padding:14px;white-space:pre-wrap;">${escapeHtml(
          record.message
        )}</div>
        <p style="margin-top:14px;font-size:12px;color:#64748B;">
          Email liên hệ: ${escapeHtml(record.contactEmail || '(Không cung cấp)')}<br/>
          Đường dẫn: ${escapeHtml(record.diagnostics?.route || '-')}<br/>
          Màn hình: ${escapeHtml(record.diagnostics?.viewport || '-')} · Chế độ: ${escapeHtml(
            record.diagnostics?.appMode || '-'
          )}
        </p>
      `
    );
    const text = `[${categoryLabel}] ${record.title}\n\n${record.message}\n\nEmail: ${
      record.contactEmail || '-'
    }\nRoute: ${record.diagnostics?.route || '-'}`;

    adminResult = await dispatchEmail({
      type: 'feedback_admin',
      to: targetAdmin,
      subject: `[Bếp Macro Feedback] ${categoryLabel}: ${record.title}`,
      html,
      text,
    });
  }

  if (record.contactEmail) {
    const html = wrapEmailLayout(
      'Chúng tôi đã nhận được góp ý của bạn',
      `
        <p style="margin-top:0;">Cảm ơn bạn đã dành thời gian gửi phản hồi cho <strong>Bếp Macro</strong>!</p>
        <p>Đội ngũ phát triển đã ghi nhận nội dung sau với mã theo dõi <strong>${escapeHtml(
          record.id
        )}</strong>:</p>
        <div style="background:#F3F5F9;border-radius:10px;padding:14px;margin:12px 0;">
          <div style="font-weight:700;color:#14213D;">${escapeHtml(record.title)}</div>
          <div style="font-size:12px;color:#64748B;margin-top:4px;">Phân loại: ${escapeHtml(
            categoryLabel
          )}</div>
        </div>
        <p>Chúng tôi sẽ xem xét và phản hồi qua email này nếu cần trao đổi thêm.</p>
      `
    );
    const text = `Cảm ơn bạn đã gửi góp ý tới Bếp Macro!\nMã phản hồi: ${record.id}\nTiêu đề: ${record.title}\nPhân loại: ${categoryLabel}`;

    receiptResult = await dispatchEmail({
      type: 'feedback_receipt',
      to: record.contactEmail,
      subject: `[Bếp Macro] Đã tiếp nhận góp ý: ${record.title}`,
      html,
      text,
    });
  }

  return { adminResult, receiptResult };
}

export async function sendWeeklySummaryEmailPreview(params: {
  email: string;
  displayName: string;
  stats: {
    loggedDays: number;
    avgCalories: number;
    targetCalories: number;
    avgProtein: number;
    targetProtein: number;
    workoutsCount: number;
    streakCount: number;
  };
}): Promise<EmailSendResult> {
  const safeName = params.displayName.trim() || 'bạn';
  const baseUrl = getAppBaseUrl();
  const s = params.stats;
  const html = wrapEmailLayout(
    'Tổng kết dinh dưỡng 7 ngày qua',
    `
      <p style="margin-top:0;">Chào <strong>${escapeHtml(safeName)}</strong>, đây là bản tổng kết nhanh tuần tập luyện vừa qua của bạn:</p>
      <table style="width:100%;border-collapse:collapse;margin:14px 0;">
        <tr>
          <td style="padding:10px;background:#F3F5F9;border-radius:8px;">
            <div style="font-size:12px;color:#64748B;">Số ngày ghi nhật ký</div>
            <div style="font-size:20px;font-weight:800;color:#14213D;">${s.loggedDays} / 7 ngày</div>
          </td>
          <td style="width:12px;"></td>
          <td style="padding:10px;background:#F3F5F9;border-radius:8px;">
            <div style="font-size:12px;color:#64748B;">Chuỗi kỷ luật</div>
            <div style="font-size:20px;font-weight:800;color:#FF4D3D;">${s.streakCount} ngày</div>
          </td>
        </tr>
      </table>
      <ul style="padding-left:18px;">
        <li>Calo trung bình: <strong>${s.avgCalories} kcal</strong> (Mục tiêu: ${s.targetCalories} kcal)</li>
        <li>Đạm trung bình: <strong>${s.avgProtein} g</strong> (Mục tiêu: ${s.targetProtein} g)</li>
        <li>Số buổi tập đã ghi: <strong>${s.workoutsCount} buổi</strong></li>
      </ul>
      <p style="margin:20px 0;">
        <a href="${escapeHtml(baseUrl)}/app" style="display:inline-block;background:#2F6BFF;color:#FFFFFF;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:10px;">Xem biểu đồ chi tiết</a>
      </p>
    `
  );
  const text = `Tổng kết tuần Bếp Macro cho ${safeName}:\n- Ngày đã ghi: ${s.loggedDays}/7\n- Chuỗi: ${s.streakCount} ngày\n- Calo TB: ${s.avgCalories}/${s.targetCalories} kcal\n- Đạm TB: ${s.avgProtein}/${s.targetProtein} g\n- Buổi tập: ${s.workoutsCount}`;

  return dispatchEmail({
    type: 'weekly_summary',
    to: params.email,
    subject: `[Bếp Macro] Tổng kết dinh dưỡng tuần (${s.loggedDays}/7 ngày)`,
    html,
    text,
  });
}
