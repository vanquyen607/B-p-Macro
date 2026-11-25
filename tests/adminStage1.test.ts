import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  appendAuditLog,
  checkMacroCalorieSanity,
  createFoodReport,
  hasAdminAccess,
  listAuditLogs,
  listFoodReports,
  parseAndValidateFoodsCsv,
  parseFirebaseCustomAttributes,
  resolveOpenReportsForFood,
  resolveServerAdminRoles,
  toSafeAdminUserSummary,
} from '../server/adminStore.ts';
import type { AdminUserSummary } from '../src/types/nutrition.ts';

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

test('parseFirebaseCustomAttributes and hasAdminAccess strictly enforce verified custom claims', () => {
  assert.deepEqual(parseFirebaseCustomAttributes(undefined), {
    isAdmin: false,
    isEditor: false,
  });
  assert.deepEqual(parseFirebaseCustomAttributes('not-json'), {
    isAdmin: false,
    isEditor: false,
  });
  assert.deepEqual(parseFirebaseCustomAttributes(JSON.stringify({ role: 'admin' })), {
    isAdmin: false,
    isEditor: false,
  });
  assert.deepEqual(parseFirebaseCustomAttributes(JSON.stringify({ editor: true })), {
    isAdmin: false,
    isEditor: true,
  });
  assert.deepEqual(parseFirebaseCustomAttributes(JSON.stringify({ admin: true })), {
    isAdmin: true,
    isEditor: true,
  });

  // Unverified accounts are always denied
  assert.equal(
    hasAdminAccess({ emailVerified: false, isAdmin: true, isEditor: true }),
    false
  );
  // Verified regular user without claims is denied
  assert.equal(
    hasAdminAccess({ emailVerified: true, isAdmin: false, isEditor: false }),
    false
  );
  // Editor can access shared routes, but NOT requireFullAdmin routes
  assert.equal(
    hasAdminAccess({
      emailVerified: true,
      isAdmin: false,
      isEditor: true,
      requireFullAdmin: false,
    }),
    true
  );
  assert.equal(
    hasAdminAccess({
      emailVerified: true,
      isAdmin: false,
      isEditor: true,
      requireFullAdmin: true,
    }),
    false
  );
  // Verified admin passes all checks
  assert.equal(
    hasAdminAccess({
      emailVerified: true,
      isAdmin: true,
      isEditor: true,
      requireFullAdmin: true,
    }),
    true
  );
});

test('resolveServerAdminRoles supports verified Starter Tier allowlist while rejecting unverified or regular emails', () => {
  // Unverified email even if in allowlist is rejected
  assert.deepEqual(
    resolveServerAdminRoles({
      email: 'vanquyen607@gmail.com',
      emailVerified: false,
      adminEmailsEnv: 'vanquyen607@gmail.com',
    }),
    { isAdmin: false, isEditor: false }
  );

  // Verified admin email from Starter Tier allowlist is granted admin + editor
  assert.deepEqual(
    resolveServerAdminRoles({
      email: 'VanQuyen607@gmail.com',
      emailVerified: true,
      adminEmailsEnv: 'vanquyen607@gmail.com',
    }),
    { isAdmin: true, isEditor: true }
  );

  // Verified editor email only gets editor
  assert.deepEqual(
    resolveServerAdminRoles({
      email: 'collab@example.com',
      emailVerified: true,
      adminEmailsEnv: 'vanquyen607@gmail.com',
      editorEmailsEnv: 'collab@example.com',
    }),
    { isAdmin: false, isEditor: true }
  );

  // Regular user gets nothing
  assert.deepEqual(
    resolveServerAdminRoles({
      email: 'member@example.com',
      emailVerified: true,
      adminEmailsEnv: 'vanquyen607@gmail.com',
    }),
    { isAdmin: false, isEditor: false }
  );
});

test('checkMacroCalorieSanity detects macro mismatch vs 4P + 4C + 9F', () => {
  const ok = checkMacroCalorieSanity({
    calories: 520,
    protein: 35,
    carbs: 60,
    fat: 15, // 140 + 240 + 135 = 515 kcal
  });
  assert.equal(ok.hasWarning, false);
  assert.equal(ok.expectedKcal, 515);

  const mismatch = checkMacroCalorieSanity({
    calories: 180,
    protein: 40,
    carbs: 60,
    fat: 20, // 160 + 240 + 180 = 580 kcal
  });
  assert.equal(mismatch.hasWarning, true);
  assert.equal(mismatch.expectedKcal, 580);
  assert.ok(mismatch.message?.includes('580'));

  const zeroCal = checkMacroCalorieSanity({
    calories: 0,
    protein: 10,
    carbs: 10,
    fat: 5,
  });
  assert.equal(zeroCal.hasWarning, true);
});

test('parseAndValidateFoodsCsv validates rows, flags invalid macros, and warns on sanity mismatch', () => {
  const csv = [
    'id,name,servingLabel,servingGrams,calories,protein,carbs,fat,source,verificationStatus',
    'com-ga-test,Cơm gà luộc test,1 đĩa,350,515,35,60,15,VDD VN,verified',
    'mon-lech-calo,Món lệch calo,1 tô,300,100,40,50,20,Ước tính,estimated',
    ',X,1 phần,-50,300,20,30,10,Test,verified',
  ].join('\n');

  const preview = parseAndValidateFoodsCsv(csv);
  assert.equal(preview.totalRows, 3);
  assert.equal(preview.validCount, 2);
  assert.equal(preview.errorCount, 1);

  assert.equal(preview.rows[0].valid, true);
  assert.equal(preview.rows[0].warning, undefined);
  assert.equal(preview.rows[0].item?.name, 'Cơm gà luộc test');

  assert.equal(preview.rows[1].valid, true);
  assert.ok(preview.rows[1].warning && preview.rows[1].warning.length > 0);

  assert.equal(preview.rows[2].valid, false);
  assert.ok(preview.rows[2].error?.includes('Thiếu tên món hợp lệ'));
});

test('toSafeAdminUserSummary strips any sensitive user fields such as bodyProgress or meal logs', () => {
  const rawWithExtra = {
    uid: 'uid_privacy_1',
    email: 'member@example.com',
    registeredAt: '2026-11-01T00:00:00.000Z',
    lastActiveAt: '2026-11-20T10:00:00.000Z',
    status: 'active',
    aiUsedToday: 2,
    onboardingCompleted: true,
    bodyProgress: [{ photoUrl: 'https://secret.example/photo.jpg', waistCm: 75 }],
    dailyLogs: [{ meals: [{ name: 'Phở bò' }] }],
  } as unknown as AdminUserSummary;

  const safe = toSafeAdminUserSummary(rawWithExtra, 4);
  assert.equal(safe.uid, 'uid_privacy_1');
  assert.equal(safe.email, 'member@example.com');
  assert.equal(safe.aiUsedToday, 4);
  assert.equal('bodyProgress' in safe, false);
  assert.equal('dailyLogs' in safe, false);
});

test('appendAuditLog records immutable entries and resolveOpenReportsForFood closes open reports on dish fix', () => {
  const auditSnap = snapshotDataFile('audit-logs.json');
  const reportsSnap = snapshotDataFile('food-reports.json');

  try {
    const log1 = appendAuditLog({
      actorUid: 'admin_1',
      actorEmail: 'vanquyen607@gmail.com',
      actorRole: 'admin',
      action: 'food_update',
      targetType: 'food',
      targetId: 'pho-bo-tai',
      summary: 'Cập nhật lại khẩu phần và đạm',
    });

    const logs = listAuditLogs(10);
    assert.ok(logs.some((l) => l.id === log1.id && l.actorRole === 'admin'));

    const rpt = createFoodReport({
      foodId: 'pho-bo-tai',
      foodName: 'Phở bò tái',
      currentSnapshot: {
        servingLabel: '1 tô',
        servingGrams: 550,
        calories: 480,
        protein: 32,
        carbs: 58,
        fat: 12,
      },
      reporterType: 'account',
      reporterEmail: 'user@example.com',
      reason: 'Khẩu phần thực tế nhiều bún hơn',
    });
    assert.equal(rpt.status, 'open');

    const resolvedCount = resolveOpenReportsForFood('pho-bo-tai', {
      resolutionNote: 'Đã cập nhật lại gram tinh bột',
      resolvedByEmail: 'vanquyen607@gmail.com',
    });
    assert.ok(resolvedCount >= 1);

    const resolvedReport = listFoodReports('resolved').find((r) => r.id === rpt.id);
    assert.ok(resolvedReport);
    assert.equal(resolvedReport.resolvedByEmail, 'vanquyen607@gmail.com');
  } finally {
    restoreDataFile('audit-logs.json', auditSnap);
    restoreDataFile('food-reports.json', reportsSnap);
  }
});
