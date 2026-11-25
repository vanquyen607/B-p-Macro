import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import * as fs from 'fs';
import * as path from 'path';

if (!getApps().length) {
  initializeApp();
}

function getFirestoreDb() {
  try {
    const cfgPath = path.resolve(__dirname, '../../firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        firestoreDatabaseId?: string;
      };
      if (cfg.firestoreDatabaseId && cfg.firestoreDatabaseId !== '(default)') {
        return getFirestore(cfg.firestoreDatabaseId);
      }
    }
  } catch {
    // fallback to default DB
  }
  return getFirestore();
}

function assertAdminClaim(auth: { uid: string; token: Record<string, unknown> } | undefined): {
  uid: string;
  email: string;
} {
  if (!auth) {
    throw new HttpsError('unauthenticated', 'Yêu cầu đăng nhập.');
  }
  if (auth.token.email_verified !== true) {
    throw new HttpsError('permission-denied', 'Email quản trị chưa được xác minh.');
  }
  if (auth.token.admin !== true) {
    throw new HttpsError(
      'permission-denied',
      'Chỉ tài khoản có custom claim admin=true mới được thực hiện thao tác này.'
    );
  }
  return {
    uid: auth.uid,
    email: typeof auth.token.email === 'string' ? auth.token.email : auth.uid,
  };
}

async function writeImmutableAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: 'food' | 'food_report' | 'feedback' | 'user' | 'config';
  targetId: string;
  summary: string;
}) {
  const db = getFirestoreDb();
  const id = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await db.collection('auditLogs').doc(id).set({
    id,
    actorUid: params.actorUid,
    actorEmail: params.actorEmail.slice(0, 150),
    actorRole: 'admin',
    action: params.action.slice(0, 60),
    targetType: params.targetType,
    targetId: params.targetId.slice(0, 128),
    summary: params.summary.slice(0, 300),
    createdAt: FieldValue.serverTimestamp(),
  });
}

/**
 * Gán hoặc gỡ quyền admin / editor qua Firebase Auth Custom Claims.
 * Lưu ý: Yêu cầu người gọi đã có custom claim admin=true.
 * Để gán admin đầu tiên, chạy script scripts/set-admin-claim.mjs với quyền IAM Service Account.
 */
export const grantAdminRole = onCall(
  { region: 'asia-southeast1' },
  async (request) => {
    const actor = assertAdminClaim(request.auth);
    const targetEmail =
      typeof request.data?.targetEmail === 'string'
        ? request.data.targetEmail.trim().toLowerCase()
        : '';
    const role = request.data?.role as 'admin' | 'editor' | 'none';

    if (!targetEmail || !['admin', 'editor', 'none'].includes(role)) {
      throw new HttpsError(
        'invalid-argument',
        'Thiếu targetEmail hoặc role không hợp lệ (admin | editor | none).'
      );
    }

    const auth = getAuth();
    const targetUser = await auth.getUserByEmail(targetEmail);
    const nextClaims =
      role === 'admin'
        ? { admin: true, editor: true }
        : role === 'editor'
        ? { admin: false, editor: true }
        : { admin: false, editor: false };

    await auth.setCustomUserClaims(targetUser.uid, nextClaims);
    await auth.revokeRefreshTokens(targetUser.uid);

    await writeImmutableAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: `role_${role}`,
      targetType: 'user',
      targetId: targetUser.uid,
      summary: `Cập nhật quyền (${role}) cho ${targetEmail}`,
    });

    return {
      ok: true,
      uid: targetUser.uid,
      email: targetEmail,
      claims: nextClaims,
    };
  }
);

/**
 * Khóa hoặc mở khóa tài khoản người dùng trên Firebase Authentication.
 */
export const adminSetUserDisabled = onCall(
  { region: 'asia-southeast1' },
  async (request) => {
    const actor = assertAdminClaim(request.auth);
    const targetUid =
      typeof request.data?.targetUid === 'string' ? request.data.targetUid.trim() : '';
    const disabled = Boolean(request.data?.disabled);

    if (!targetUid || targetUid === actor.uid) {
      throw new HttpsError(
        'invalid-argument',
        'UID không hợp lệ hoặc không thể tự khóa chính tài khoản admin đang thao tác.'
      );
    }

    const auth = getAuth();
    await auth.updateUser(targetUid, { disabled });
    if (disabled) {
      await auth.revokeRefreshTokens(targetUid);
    }

    await writeImmutableAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: disabled ? 'user_locked' : 'user_unlocked',
      targetType: 'user',
      targetId: targetUid,
      summary: `${disabled ? 'Khóa' : 'Mở khóa'} tài khoản Firebase Auth ${targetUid}`,
    });

    return { ok: true, uid: targetUid, disabled };
  }
);

/**
 * Xử lý yêu cầu xóa dữ liệu người dùng (Firestore subcollections, Storage progress_photos, Auth user)
 * mà KHÔNG đọc hay phơi bày nội dung ảnh / nhật ký ăn uống của người dùng.
 */
export const adminDeleteUserData = onCall(
  { region: 'asia-southeast1' },
  async (request) => {
    const actor = assertAdminClaim(request.auth);
    const targetUid =
      typeof request.data?.targetUid === 'string' ? request.data.targetUid.trim() : '';

    if (!targetUid || targetUid === actor.uid) {
      throw new HttpsError('invalid-argument', 'UID không hợp lệ.');
    }

    const db = getFirestoreDb();
    const userRef = db.collection('users').doc(targetUid);
    const subcollections = [
      'dailyLogs',
      'mealPlans',
      'weeklyPlans',
      'bodyProgress',
      'settings',
    ];

    for (const sub of subcollections) {
      const snap = await userRef.collection(sub).listDocuments();
      if (snap.length > 0) {
        const batch = db.batch();
        for (const docRef of snap) {
          batch.delete(docRef);
        }
        await batch.commit();
      }
    }
    await userRef.delete();

    // Xóa toàn bộ ảnh tiến độ riêng tư trong Firebase Storage mà không đọc nội dung
    try {
      const bucket = getStorage().bucket();
      await bucket.deleteFiles({ prefix: `progress_photos/${targetUid}/` });
    } catch {
      // Bỏ qua nếu chưa có bucket hoặc không có ảnh
    }

    try {
      await getAuth().deleteUser(targetUid);
    } catch {
      // Tài khoản Auth có thể đã bị xóa trước đó
    }

    await writeImmutableAuditLog({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: 'user_data_deleted',
      targetType: 'user',
      targetId: targetUid,
      summary: `Xóa toàn bộ dữ liệu Firestore, Storage và tài khoản Auth cho UID ${targetUid}`,
    });

    return { ok: true, uid: targetUid };
  }
);
