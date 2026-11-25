import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  deleteAnnouncement,
  getAIRuntimeConfig,
  getLandingCmsContent,
  getPublicRuntimeConfig,
  resetLandingCmsContent,
  updateAIRuntimeConfig,
  updateLandingCmsContent,
  upsertAnnouncement,
} from '../server/runtimeConfigStore.ts';
import {
  consumeAIQuotaTurn,
  getAIQuotaStatus,
  getVietnamDayInfo,
} from '../server/aiQuotaStore.ts';
import {
  appendAuditLog,
  exportAuditLogsToCsv,
  exportMonthlyReportToCsv,
  getMonthlyReport,
  listAuditLogs,
  recordTelemetryEvent,
} from '../server/adminStore.ts';

function snapshotDataFile(filename: string): string | null {
  const fullPath = path.resolve(process.cwd(), '.data', filename);
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : null;
}

function restoreDataFile(filename: string, snapshot: string | null): void {
  const dir = path.resolve(process.cwd(), '.data');
  const fullPath = path.join(dir, filename);
  if (snapshot === null) {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } else {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, snapshot, 'utf8');
  }
}

test('AIRuntimeConfig clamps bounds and integrates live with getAIQuotaStatus and consumeAIQuotaTurn', () => {
  const cfgSnap = snapshotDataFile('system-config.json');
  const usageSnap = snapshotDataFile('ai-usage.json');

  try {
    const updated = updateAIRuntimeConfig(
      {
        aiEnabled: false,
        aiDisabledMessage: 'Bảo trì hệ thống AI 15 phút',
        dailyLimitAccount: 250, // clamped to 100
        dailyLimitGuest: 0, // zero blocks guests cleanly
        minCooldownMs: 500, // clamped to 1000
        burstMaxRequests: 99, // clamped to 30
      },
      'vanquyen607@gmail.com'
    );

    assert.equal(updated.aiEnabled, false);
    assert.equal(updated.dailyLimitAccount, 100);
    assert.equal(updated.dailyLimitGuest, 0);
    assert.equal(updated.minCooldownMs, 1000);
    assert.equal(updated.burstMaxRequests, 30);

    const reloaded = getAIRuntimeConfig();
    assert.equal(reloaded.aiEnabled, false);
    assert.equal(reloaded.dailyLimitAccount, 100);

    const accountCaller = {
      tier: 'account' as const,
      actorKey: 'uid:stage2_test_u1',
      ipKey: '127.0.0.1',
    };
    const guestCaller = {
      tier: 'guest' as const,
      actorKey: 'guest:stage2_test_g1',
      ipKey: '127.0.0.99',
    };

    const accStatus = getAIQuotaStatus(accountCaller);
    assert.equal(accStatus.limit, 100);
    assert.equal(accStatus.remaining, 100);

    const guestAttempt = consumeAIQuotaTurn(guestCaller);
    assert.equal(guestAttempt.allowed, false);
    assert.equal(guestAttempt.quota.limit, 0);
  } finally {
    restoreDataFile('system-config.json', cfgSnap);
    restoreDataFile('ai-usage.json', usageSnap);
  }
});

test('Announcements CRUD updates public config and filters out disabled banners', () => {
  const cfgSnap = snapshotDataFile('system-config.json');

  try {
    const activeBanner = upsertAnnouncement({
      title: 'Cập nhật thực đơn mới',
      message: 'Đã bổ sung thêm 20 món ăn chuẩn macro.',
      tone: 'success',
      target: 'all',
      enabled: true,
      ctaLabel: 'Xem nguồn',
      ctaUrl: '/sources',
    });

    const hiddenBanner = upsertAnnouncement({
      title: 'Bản nháp nội bộ',
      message: 'Chưa hiển thị cho người dùng.',
      tone: 'warning',
      target: 'app',
      enabled: false,
    });

    const pub1 = getPublicRuntimeConfig();
    assert.ok(pub1.announcements.some((a) => a.id === activeBanner.id));
    assert.equal(
      pub1.announcements.some((a) => a.id === hiddenBanner.id),
      false
    );

    const removed = deleteAnnouncement(activeBanner.id);
    assert.ok(removed);
    const pub2 = getPublicRuntimeConfig();
    assert.equal(
      pub2.announcements.some((a) => a.id === activeBanner.id),
      false
    );
  } finally {
    restoreDataFile('system-config.json', cfgSnap);
  }
});

test('Landing CMS updates hero/gallery/faqs and resets cleanly to defaults', () => {
  const cfgSnap = snapshotDataFile('system-config.json');

  try {
    const initial = getLandingCmsContent();
    const initialHeadline = initial.hero.headline;

    const updated = updateLandingCmsContent({
      hero: {
        ...initial.hero,
        headline: 'Tiêu đề Landing mới cho chiến dịch Tết',
      },
    });
    assert.equal(updated.hero.headline, 'Tiêu đề Landing mới cho chiến dịch Tết');

    const pub = getPublicRuntimeConfig();
    assert.equal(
      pub.landingCms.hero.headline,
      'Tiêu đề Landing mới cho chiến dịch Tết'
    );

    assert.throws(() => {
      updateLandingCmsContent({ gallery: [] });
    }, /ít nhất 1 món ăn/);

    const reset = resetLandingCmsContent();
    assert.equal(reset.hero.headline, initialHeadline);
  } finally {
    restoreDataFile('system-config.json', cfgSnap);
  }
});

test('getMonthlyReport & exportMonthlyReportToCsv aggregate non-PII metrics cleanly', () => {
  const telemetrySnap = snapshotDataFile('telemetry-daily.json');

  try {
    const todayKey = getVietnamDayInfo().dateKey;
    const month = todayKey.slice(0, 7);

    recordTelemetryEvent({
      dateKey: todayKey,
      visitorHash: 'anon_hash_a1',
      type: 'new_user',
    });
    recordTelemetryEvent({
      dateKey: todayKey,
      visitorHash: 'anon_hash_a1',
      type: 'meal_logged',
    });
    recordTelemetryEvent({
      dateKey: todayKey,
      visitorHash: 'anon_hash_b2',
      type: 'ai_call',
    });

    const report = getMonthlyReport(month);
    assert.equal(report.month, month);
    assert.ok(report.summary.daysWithActivity >= 1);
    assert.ok(report.summary.totalNewUsers >= 1);
    assert.ok(report.summary.totalMealsLogged >= 1);
    assert.ok(report.summary.totalAiCalls >= 1);
    assert.ok(report.summary.peakDau >= 2);

    const csv = exportMonthlyReportToCsv(month);
    assert.ok(csv.includes(`Bao cao tong hop thang ${month}`));
    assert.ok(csv.includes('khong chua PII'));
    assert.ok(csv.includes(`TONG_${month}`));
    assert.equal(csv.includes('anon_hash_'), false);
  } finally {
    restoreDataFile('telemetry-daily.json', telemetrySnap);
  }
});

test('listAuditLogs filters by targetType/actorRole/search and exports valid CSV', () => {
  const auditSnap = snapshotDataFile('audit-logs.json');

  try {
    appendAuditLog({
      actorUid: 'u_admin',
      actorEmail: 'vanquyen607@gmail.com',
      actorRole: 'admin',
      action: 'ai_config_updated',
      targetType: 'config',
      targetId: 'ai-runtime',
      summary: 'Điều chỉnh giới hạn AI khách dùng thử xuống 2 lượt/ngày',
    });

    appendAuditLog({
      actorUid: 'u_editor',
      actorEmail: 'editor@bepmacro.vn',
      actorRole: 'editor',
      action: 'food_updated',
      targetType: 'food',
      targetId: 'pho-bo-tai',
      summary: 'Cập nhật kcal món phở bò tái',
    });

    const configOnly = listAuditLogs({
      targetType: 'config',
      actorRole: 'admin',
      search: 'ai-runtime',
    });
    assert.ok(configOnly.some((l) => l.action === 'ai_config_updated'));
    assert.equal(
      configOnly.some((l) => l.action === 'food_updated'),
      false
    );

    const csv = exportAuditLogsToCsv(50);
    assert.ok(csv.includes('id,createdAt,actorEmail,actorRole,action,targetType,targetId,summary'));
    assert.ok(csv.includes('ai_config_updated'));
  } finally {
    restoreDataFile('audit-logs.json', auditSnap);
  }
});
