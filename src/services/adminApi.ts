import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_LANDING_CMS } from '../data/landingDefaults';
import {
  AdminFeedbackRecord,
  AdminFeedbackStatus,
  AdminMonthlyReport,
  AdminOverviewMetrics,
  AdminUserSummary,
  AIRuntimeConfig,
  AuditLogRecord,
  DietPreference,
  FoodReportRecord,
  FoodReportStatus,
  LandingCmsContent,
  MealType,
  SystemAnnouncement,
  VietnameseFood,
} from '../types/nutrition';
import { sanitizeCsvCell, sanitizeImageSrc } from '../utils/urlSafety';
import {
  appendAuditLogToFirestore,
  createFirestoreSafeId,
  DEFAULT_AI_SETTINGS,
  ensureBuiltInFoodsSeededInFirestore,
  fetchAllFoodsForAdminFromFirestore,
  listAuditLogsFromFirestore,
  listFeedbackFromFirestore,
  listFoodReportsFromFirestore,
  listUserDirectoryFromFirestore,
  readAISettingsFromFirestore,
  readPublicAppConfigFromFirestore,
  sanitizeAnnouncementList,
  sanitizeFoodForFirestore,
  sanitizeLandingCmsPayload,
  writeAISettingsToFirestore,
  writePublicAppConfigToFirestore,
} from './firestoreOps';

export interface AdminSessionInfo {
  uid: string;
  email: string;
  role: 'admin' | 'editor';
  hasMfa: boolean;
  mfaFactorCount: number;
}

export interface MacroSanityWarning {
  hasWarning: boolean;
  expectedKcal: number;
  diffKcal: number;
  diffPercent: number;
  message?: string;
}

export function evaluateMacroSanity(input: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}): MacroSanityWarning {
  const calories = Math.max(0, Number(input.calories) || 0);
  const protein = Math.max(0, Number(input.protein) || 0);
  const carbs = Math.max(0, Number(input.carbs) || 0);
  const fat = Math.max(0, Number(input.fat) || 0);
  const expectedKcal = Math.round(protein * 4 + carbs * 4 + fat * 9);
  const diffKcal = Math.abs(calories - expectedKcal);
  const base = Math.max(1, calories, expectedKcal);
  const diffPercent = Math.round((diffKcal / base) * 100);

  if (calories === 0 && expectedKcal > 25) {
    return {
      hasWarning: true,
      expectedKcal,
      diffKcal,
      diffPercent,
      message: `Tổng kcal đang bằng 0 nhưng 4P+4C+9F = ${expectedKcal} kcal.`,
    };
  }
  if (diffKcal > 60 && diffPercent > 15) {
    return {
      hasWarning: true,
      expectedKcal,
      diffKcal,
      diffPercent,
      message: `Chênh lệch ${diffKcal} kcal (${diffPercent}%) so với công thức 4P+4C+9F = ${expectedKcal} kcal.`,
    };
  }
  return { hasWarning: false, expectedKcal, diffKcal, diffPercent };
}

async function adminFetch<T>(
  user: User,
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const idToken = await user.getIdToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
      ...(init.headers || {}),
    },
  });

  if (!res.ok) {
    let errMsg = `Lỗi máy chủ (${res.status})`;
    try {
      const parsed = (await res.json()) as { error?: string };
      if (parsed.error) errMsg = parsed.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }
  return (await res.json()) as T;
}

function triggerCsvDownload(csvText: string, filename: string): void {
  const bomContent = csvText.startsWith('\uFEFF') ? csvText : `\uFEFF${csvText}`;
  const blob = new Blob([bomContent], { type: 'text/csv;charset=utf-8;' });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objUrl);
}

async function getActorRole(user: User): Promise<'admin' | 'editor'> {
  try {
    const info = await fetchAdminMe(user);
    return info.role;
  } catch {
    const email = (user.email || '').toLowerCase();
    return email === 'vanquyen607@gmail.com' ? 'admin' : 'editor';
  }
}

export function fetchAdminMe(user: User): Promise<AdminSessionInfo> {
  return adminFetch<AdminSessionInfo>(user, '/api/admin/me');
}

export async function fetchAdminOverview(
  user: User,
  days: number = 14
): Promise<AdminOverviewMetrics> {
  const [serverOverview, users, reports, feedbackItems] = await Promise.all([
    adminFetch<AdminOverviewMetrics>(
      user,
      `/api/admin/overview?days=${encodeURIComponent(days)}`
    ).catch(() => null),
    listUserDirectoryFromFirestore().catch(() => [] as AdminUserSummary[]),
    listFoodReportsFromFirestore('open').catch(() => [] as FoodReportRecord[]),
    listFeedbackFromFirestore().catch(() => [] as AdminFeedbackRecord[]),
  ]);

  const todayKey =
    serverOverview?.todayKey ||
    new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const weekCutoffIso = new Date(Date.now() - 7 * 86400_000).toISOString();
  const todayRegistered = users.filter((u) => u.registeredAt.slice(0, 10) === todayKey).length;
  const dauCount = users.filter((u) => u.lastActiveAt.slice(0, 10) === todayKey).length;
  const wauCount = users.filter((u) => u.lastActiveAt >= weekCutoffIso).length;
  const onboarded = users.filter((u) => u.onboardingCompleted).length;
  const openFeedbackCount = feedbackItems.filter((f) => f.status !== 'done').length;

  const totalRegisteredUsers = Math.max(
    users.length,
    serverOverview?.kpis?.totalRegisteredUsers ?? 0
  );
  const totalOnboardedUsers = Math.max(
    onboarded,
    serverOverview?.kpis?.totalOnboardedUsers ?? 0
  );

  return {
    todayKey,
    kpis: {
      newUsersToday: Math.max(
        todayRegistered,
        serverOverview?.kpis?.newUsersToday ?? 0
      ),
      dau: Math.max(dauCount, serverOverview?.kpis?.dau ?? 0),
      wau: Math.max(wauCount, serverOverview?.kpis?.wau ?? 0),
      onboardingCompletionRate:
        totalRegisteredUsers > 0
          ? Math.round((totalOnboardedUsers / totalRegisteredUsers) * 100)
          : 0,
      totalRegisteredUsers,
      totalOnboardedUsers,
      mealsLoggedToday: serverOverview?.kpis?.mealsLoggedToday ?? 0,
      mealsLogged7d: serverOverview?.kpis?.mealsLogged7d ?? 0,
      aiCallsToday: serverOverview?.kpis?.aiCallsToday ?? 0,
      openFoodReports: reports.length,
      openFeedback: openFeedbackCount + (serverOverview?.kpis?.openFeedback ?? 0),
    },
    series: serverOverview?.series || [],
  };
}

export async function fetchAdminFeedback(
  user: User,
  filters?: { status?: string; category?: string; search?: string }
): Promise<{ items: AdminFeedbackRecord[] }> {
  const [fsItems, serverRes] = await Promise.all([
    listFeedbackFromFirestore(),
    adminFetch<{ items: AdminFeedbackRecord[] }>(
      user,
      '/api/admin/feedback'
    ).catch(() => ({ items: [] as AdminFeedbackRecord[] })),
  ]);

  const byId = new Map<string, AdminFeedbackRecord>();
  for (const s of serverRes.items) byId.set(s.id, s);
  for (const f of fsItems) byId.set(f.id, f);

  const q = (filters?.search || '').trim().toLowerCase();
  const filtered = Array.from(byId.values())
    .filter((item) => {
      if (filters?.status && filters.status !== 'all' && item.status !== filters.status) {
        return false;
      }
      if (
        filters?.category &&
        filters.category !== 'all' &&
        item.category !== filters.category
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.message} ${item.contactEmail || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { items: filtered };
}

export async function updateAdminFeedback(
  user: User,
  id: string,
  patch: {
    status?: AdminFeedbackStatus;
    assigneeEmail?: string;
    internalNotes?: string;
  }
): Promise<{ item: AdminFeedbackRecord }> {
  const path = `feedback/${id}`;
  const ref = doc(db, 'feedback', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (patch.status) updatePayload.status = patch.status;
      if (patch.assigneeEmail !== undefined) {
        updatePayload.assigneeEmail = patch.assigneeEmail.slice(0, 150);
      }
      if (patch.internalNotes !== undefined) {
        updatePayload.internalNotes = patch.internalNotes.slice(0, 1000);
      }
      await updateDoc(ref, updatePayload);
      const role = await getActorRole(user);
      await appendAuditLogToFirestore(user, role, {
        action: 'feedback_updated',
        targetType: 'feedback',
        targetId: id,
        summary: `Cập nhật góp ý ${id} (status: ${patch.status || 'unchanged'})`,
      });
      const updatedSnap = await getDoc(ref);
      const d = updatedSnap.data() as Record<string, unknown>;
      return {
        item: {
          id: String(d.id || id),
          actorKey: String(d.actorKey || ''),
          category: (d.category as AdminFeedbackRecord['category']) || 'other',
          title: String(d.title || ''),
          message: String(d.message || ''),
          contactEmail: typeof d.contactEmail === 'string' ? d.contactEmail : undefined,
          status: (d.status as AdminFeedbackStatus) || 'new',
          assigneeEmail:
            typeof d.assigneeEmail === 'string' ? d.assigneeEmail : undefined,
          internalNotes:
            typeof d.internalNotes === 'string' ? d.internalNotes : undefined,
          repliedAt: typeof d.repliedAt === 'string' ? d.repliedAt : undefined,
          replySummary:
            typeof d.replySummary === 'string' ? d.replySummary : undefined,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return adminFetch<{ item: AdminFeedbackRecord }>(
    user,
    `/api/admin/feedback/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }
  );
}

export async function replyAdminFeedback(
  user: User,
  id: string,
  replyMessage: string
): Promise<{
  ok: boolean;
  item: AdminFeedbackRecord;
  emailResult: { delivered: boolean; mode: string; id: string };
}> {
  const path = `feedback/${id}`;
  const ref = doc(db, 'feedback', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const contactEmail = typeof data.contactEmail === 'string' ? data.contactEmail : '';
      const repliedAt = new Date().toISOString();
      const replySummary = replyMessage.trim().slice(0, 500);

      await updateDoc(ref, {
        status: 'done',
        repliedAt,
        replySummary,
        updatedAt: serverTimestamp(),
      });

      const role = await getActorRole(user);
      await appendAuditLogToFirestore(user, role, {
        action: 'feedback_replied',
        targetType: 'feedback',
        targetId: id,
        summary: `Phản hồi góp ý "${String(data.title || id).slice(0, 80)}"`,
      });

      // Best-effort server outbound email dispatch if contactEmail exists
      let emailResult = {
        delivered: false,
        mode: 'firestore-recorded',
        id: createFirestoreSafeId('mail'),
      };
      if (contactEmail) {
        try {
          const srv = await adminFetch<{
            emailResult?: { delivered: boolean; mode: string; id: string };
          }>(user, `/api/admin/feedback/${encodeURIComponent(id)}/reply`, {
            method: 'POST',
            body: JSON.stringify({ replyMessage }),
          });
          if (srv.emailResult) emailResult = srv.emailResult;
        } catch {
          // Recorded on Firestore even if feedback only lived in Firestore and not in server memory
        }
      }

      return {
        ok: true,
        item: {
          id,
          actorKey: String(data.actorKey || ''),
          category: (data.category as AdminFeedbackRecord['category']) || 'other',
          title: String(data.title || ''),
          message: String(data.message || ''),
          contactEmail: contactEmail || undefined,
          status: 'done',
          assigneeEmail:
            typeof data.assigneeEmail === 'string' ? data.assigneeEmail : undefined,
          internalNotes:
            typeof data.internalNotes === 'string' ? data.internalNotes : undefined,
          repliedAt,
          replySummary,
          createdAt: repliedAt,
          updatedAt: repliedAt,
        },
        emailResult,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return adminFetch(user, `/api/admin/feedback/${encodeURIComponent(id)}/reply`, {
    method: 'POST',
    body: JSON.stringify({ replyMessage }),
  });
}

export async function fetchAdminFoodReports(
  _user: User,
  status: 'all' | FoodReportStatus = 'all'
): Promise<{ items: FoodReportRecord[] }> {
  const items = await listFoodReportsFromFirestore(status);
  return { items };
}

export async function updateAdminFoodReportStatus(
  user: User,
  id: string,
  payload: { status: FoodReportStatus; resolutionNote?: string }
): Promise<{ item: FoodReportRecord }> {
  const path = `foodReports/${id}`;
  const ref = doc(db, 'foodReports', id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Không tìm thấy báo cáo số liệu sai trên Firestore.');
    }
    const existing = snap.data() as Record<string, unknown>;
    await updateDoc(ref, {
      status: payload.status,
      ...(payload.resolutionNote?.trim()
        ? { resolutionNote: payload.resolutionNote.trim().slice(0, 400) }
        : {}),
      resolvedByEmail: (user.email || '').slice(0, 150),
      updatedAt: serverTimestamp(),
    });
    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: 'food_report_updated',
      targetType: 'food_report',
      targetId: id,
      summary: `Cập nhật báo cáo ${id} -> ${payload.status}`,
    });

    return {
      item: {
        id,
        foodId: String(existing.foodId || ''),
        foodName: String(existing.foodName || ''),
        currentSnapshot:
          (existing.currentSnapshot as FoodReportRecord['currentSnapshot']) || {
            servingLabel: '1 phần',
            servingGrams: 100,
            calories: 0,
            protein: 0,
            carbs: 0,
            fat: 0,
          },
        reporterType: existing.reporterType === 'guest' ? 'guest' : 'account',
        reporterEmail:
          typeof existing.reporterEmail === 'string' ? existing.reporterEmail : undefined,
        reason: String(existing.reason || ''),
        suggestedCorrection:
          typeof existing.suggestedCorrection === 'string'
            ? existing.suggestedCorrection
            : undefined,
        status: payload.status,
        resolutionNote: payload.resolutionNote?.trim(),
        resolvedByEmail: user.email || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface AdminFoodsResponse {
  items: VietnameseFood[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function fetchAdminFoods(
  _user: User,
  params?: {
    search?: string;
    status?: 'all' | 'verified' | 'estimated';
    visibility?: 'all' | 'visible' | 'hidden';
    page?: number;
    pageSize?: number;
  }
): Promise<AdminFoodsResponse> {
  const { foods } = await fetchAllFoodsForAdminFromFirestore();
  const q = (params?.search || '').trim().toLowerCase();
  const status = params?.status || 'all';
  const visibility = params?.visibility || 'all';
  const pageSize = Math.max(5, Math.min(100, Number(params?.pageSize) || 12));

  const filtered = foods.filter((f) => {
    if (status !== 'all' && f.verificationStatus !== status) return false;
    if (visibility === 'visible' && f.hidden) return false;
    if (visibility === 'hidden' && !f.hidden) return false;
    if (q) {
      const hay = `${f.id} ${f.name} ${f.shortDesc} ${f.source || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, Number(params?.page) || 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize,
    totalPages,
  };
}

function slugifyFoodId(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(16).slice(2, 6);
  return `${base || 'mon-an'}_${suffix}`;
}

export async function createAdminFoodApi(
  user: User,
  payload: Partial<VietnameseFood>
): Promise<{ item: VietnameseFood; sanity: MacroSanityWarning }> {
  await ensureBuiltInFoodsSeededInFirestore();
  const cleanName = String(payload.name || '').trim();
  if (cleanName.length < 2) {
    throw new Error('Tên món ăn phải có ít nhất 2 ký tự.');
  }

  const id =
    payload.id && /^[a-zA-Z0-9_-]{2,80}$/.test(payload.id.trim())
      ? payload.id.trim()
      : slugifyFoodId(cleanName);

  const sanitized = sanitizeFoodForFirestore({
    ...payload,
    id,
    name: cleanName,
    imageUrl:
      sanitizeImageSrc(
        payload.imageUrl,
        '/src/assets/images/com_tam_healthy_1795137204987.jpg'
      ) || '/src/assets/images/com_tam_healthy_1795137204987.jpg',
    ingredients:
      Array.isArray(payload.ingredients) && payload.ingredients.length > 0
        ? payload.ingredients
        : [
            {
              name: cleanName,
              amount: Math.max(10, Math.round(Number(payload.servingGrams) || 250)),
              unit: 'g',
              category: 'Thịt & Cá',
            },
          ],
  });

  const path = `foods/${id}`;
  try {
    await setDoc(doc(db, 'foods', id), {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: 'food_created',
      targetType: 'food',
      targetId: id,
      summary: `Thêm món mới "${cleanName}" (${Number(sanitized.calories)} kcal)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const created: VietnameseFood = {
    ...(sanitized as unknown as VietnameseFood),
    updatedAt: new Date().toISOString(),
  };
  return {
    item: created,
    sanity: evaluateMacroSanity(created),
  };
}

export async function updateAdminFoodApi(
  user: User,
  id: string,
  payload: Partial<VietnameseFood> & { resolveOpenReports?: boolean }
): Promise<{
  item: VietnameseFood;
  sanity: MacroSanityWarning;
  autoResolvedCount: number;
}> {
  await ensureBuiltInFoodsSeededInFirestore();
  const path = `foods/${id}`;
  const ref = doc(db, 'foods', id);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Không tìm thấy món ăn để cập nhật trên Firestore.');
    }
    const existing = snap.data() as Record<string, unknown>;
    const merged: Partial<VietnameseFood> & { id: string } = {
      ...(existing as unknown as VietnameseFood),
      ...payload,
      id,
    };
    const sanitized = sanitizeFoodForFirestore(merged);
    const { id: _id, ...updatable } = sanitized;

    await updateDoc(ref, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });

    let autoResolvedCount = 0;
    if (payload.resolveOpenReports) {
      const openSnap = await getDocs(
        query(collection(db, 'foodReports'), where('status', '==', 'open'))
      );
      const matching = openSnap.docs.filter((d) => d.data().foodId === id);
      if (matching.length > 0) {
        const batch = writeBatch(db);
        for (const r of matching) {
          batch.update(r.ref, {
            status: 'resolved',
            resolutionNote: 'Admin đã cập nhật lại số liệu dinh dưỡng của món ăn.',
            resolvedByEmail: (user.email || '').slice(0, 150),
            updatedAt: serverTimestamp(),
          });
          autoResolvedCount++;
        }
        await batch.commit();
      }
    }

    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: 'food_updated',
      targetType: 'food',
      targetId: id,
      summary: `Cập nhật món "${String(sanitized.name)}" (${Number(sanitized.calories)} kcal)${
        autoResolvedCount > 0 ? ` · đóng ${autoResolvedCount} báo cáo` : ''
      }`,
    });

    const item: VietnameseFood = {
      ...(sanitized as unknown as VietnameseFood),
      updatedAt: new Date().toISOString(),
    };
    return {
      item,
      sanity: evaluateMacroSanity(item),
      autoResolvedCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleAdminFoodVisibility(
  user: User,
  id: string,
  hidden: boolean
): Promise<{ item: VietnameseFood }> {
  await ensureBuiltInFoodsSeededInFirestore();
  const path = `foods/${id}`;
  const ref = doc(db, 'foods', id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Không tìm thấy món ăn trên Firestore.');
    }
    const existing = snap.data() as Record<string, unknown>;
    await updateDoc(ref, {
      hidden: Boolean(hidden),
      updatedAt: serverTimestamp(),
    });
    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: hidden ? 'food_hidden' : 'food_shown',
      targetType: 'food',
      targetId: id,
      summary: `${hidden ? 'Ẩn' : 'Hiện'} món "${String(existing.name || id)}" khỏi người dùng`,
    });
    return {
      item: {
        ...(existing as unknown as VietnameseFood),
        id,
        hidden: Boolean(hidden),
        updatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminFoodApi(
  user: User,
  id: string
): Promise<{ ok: boolean; deletedId: string }> {
  await ensureBuiltInFoodsSeededInFirestore();
  const path = `foods/${id}`;
  const ref = doc(db, 'foods', id);
  try {
    const snap = await getDoc(ref);
    const name = snap.exists() ? String(snap.data().name || id) : id;
    await deleteDoc(ref);
    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: 'food_deleted',
      targetType: 'food',
      targetId: id,
      summary: `Xóa món ăn "${name}" khỏi kho dữ liệu Firestore`,
    });
    return { ok: true, deletedId: id };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function downloadAdminFoodsCsv(_user: User): Promise<void> {
  const { foods } = await fetchAllFoodsForAdminFromFirestore();
  const headers = [
    'id',
    'name',
    'servingLabel',
    'servingGrams',
    'calories',
    'protein',
    'carbs',
    'fat',
    'mealTypes',
    'dietFlags',
    'allergens',
    'source',
    'verificationStatus',
    'hidden',
    'shortDesc',
  ];
  const lines = [headers.join(',')];
  for (const f of foods) {
    lines.push(
      [
        f.id,
        f.name,
        f.servingLabel,
        f.servingGrams,
        f.calories,
        f.protein,
        f.carbs,
        f.fat,
        f.mealTypes.join('|'),
        f.dietFlags.join('|'),
        f.allergens.join('|'),
        f.source || 'VDD Quốc gia',
        f.verificationStatus || 'verified',
        f.hidden ? 'true' : 'false',
        f.shortDesc,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }
  triggerCsvDownload(
    lines.join('\n'),
    `bep-macro-foods-${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export interface CsvImportPreviewResponse {
  dryRun: boolean;
  totalRows: number;
  validCount: number;
  errorCount: number;
  createdCount?: number;
  updatedCount?: number;
  rows: Array<{
    rowNumber: number;
    valid: boolean;
    error?: string;
    warning?: string;
    item?: Partial<VietnameseFood>;
  }>;
}

function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
  }
  return rows;
}

const VALID_MEAL_TYPES = new Set<MealType>(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_DIETS = new Set<DietPreference>([
  'vegetarian',
  'vegan',
  'low-carb',
  'high-protein',
  'gluten-free',
  'dairy-free',
]);

export async function importAdminFoodsCsv(
  user: User,
  csvText: string,
  dryRun: boolean
): Promise<CsvImportPreviewResponse> {
  if (!csvText || csvText.length > 512_000) {
    throw new Error('Nội dung CSV trống hoặc vượt quá 500 KB.');
  }

  const parsedRows = parseCsvRows(csvText);
  if (parsedRows.length < 2) {
    return { dryRun, totalRows: 0, validCount: 0, errorCount: 0, rows: [] };
  }

  const headerMap = parsedRows[0].map((h) => h.trim().toLowerCase());
  const col = (row: string[], key: string): string => {
    const idx = headerMap.indexOf(key.toLowerCase());
    return idx >= 0 ? (row[idx] ?? '').trim() : '';
  };

  const previewRows: CsvImportPreviewResponse['rows'] = [];
  for (let i = 1; i < parsedRows.length; i++) {
    const row = parsedRows[i];
    const rowNumber = i + 1;
    const name = col(row, 'name');
    const servingLabel = col(row, 'servinglabel') || '1 phần';
    const servingGrams = Number(col(row, 'servinggrams'));
    const calories = Number(col(row, 'calories'));
    const protein = Number(col(row, 'protein'));
    const carbs = Number(col(row, 'carbs'));
    const fat = Number(col(row, 'fat'));

    if (!name || name.length < 2) {
      previewRows.push({ rowNumber, valid: false, error: 'Thiếu tên món ăn (>= 2 ký tự).' });
      continue;
    }
    if (!Number.isFinite(servingGrams) || servingGrams <= 0 || servingGrams > 5000) {
      previewRows.push({ rowNumber, valid: false, error: 'servingGrams phải từ 1 đến 5000.' });
      continue;
    }
    if (
      ![calories, protein, carbs, fat].every((n) => Number.isFinite(n) && n >= 0 && n <= 5000)
    ) {
      previewRows.push({
        rowNumber,
        valid: false,
        error: 'Calo hoặc macro (protein/carbs/fat) không hợp lệ.',
      });
      continue;
    }

    const mealTypes = col(row, 'mealtypes')
      .split('|')
      .map((s) => s.trim() as MealType)
      .filter((m) => VALID_MEAL_TYPES.has(m));
    const dietFlags = col(row, 'dietflags')
      .split('|')
      .map((s) => s.trim() as DietPreference)
      .filter((d) => VALID_DIETS.has(d));
    const allergens = col(row, 'allergens')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean) as VietnameseFood['allergens'];

    const item: Partial<VietnameseFood> = {
      id: col(row, 'id') || undefined,
      name,
      servingLabel,
      servingGrams: Math.round(servingGrams),
      calories: Math.round(calories),
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fat: Math.round(fat),
      mealTypes: mealTypes.length ? mealTypes : ['lunch', 'dinner'],
      dietFlags,
      allergens,
      source: col(row, 'source') || 'Nhập từ CSV',
      verificationStatus:
        col(row, 'verificationstatus') === 'estimated' ? 'estimated' : 'verified',
      hidden: col(row, 'hidden').toLowerCase() === 'true',
      shortDesc: col(row, 'shortdesc') || 'Món Việt nhập từ bảng CSV chuẩn hóa.',
    };
    const sanity = evaluateMacroSanity({
      calories: item.calories || 0,
      protein: item.protein || 0,
      carbs: item.carbs || 0,
      fat: item.fat || 0,
    });
    previewRows.push({
      rowNumber,
      valid: true,
      warning: sanity.hasWarning ? sanity.message : undefined,
      item,
    });
  }

  const validRows = previewRows.filter((r) => r.valid && r.item);
  const errorCount = previewRows.length - validRows.length;

  if (dryRun) {
    return {
      dryRun: true,
      totalRows: previewRows.length,
      validCount: validRows.length,
      errorCount,
      rows: previewRows,
    };
  }

  if (errorCount > 0) {
    throw new Error(`Có ${errorCount} dòng lỗi. Hãy sửa file CSV trước khi lưu.`);
  }

  const existingFoods = await ensureBuiltInFoodsSeededInFirestore();
  const existingIds = new Set(existingFoods.map((f) => f.id));
  let createdCount = 0;
  let updatedCount = 0;

  const batch = writeBatch(db);
  for (const r of validRows) {
    const raw = r.item!;
    const targetId =
      raw.id && /^[a-zA-Z0-9_-]{2,80}$/.test(raw.id)
        ? raw.id
        : slugifyFoodId(raw.name || 'mon-an');
    const isUpdate = existingIds.has(targetId);
    const sanitized = sanitizeFoodForFirestore({
      ...raw,
      id: targetId,
      ingredients: [
        {
          name: raw.name || 'Thành phần chính',
          amount: raw.servingGrams || 100,
          unit: 'g',
          category: 'Thịt & Cá',
        },
      ],
    });
    const ref = doc(db, 'foods', targetId);
    if (isUpdate) {
      const { id: _id, ...updatable } = sanitized;
      batch.update(ref, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
      updatedCount++;
    } else {
      batch.set(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdCount++;
    }
  }

  try {
    await batch.commit();
    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: 'foods_csv_imported',
      targetType: 'food',
      targetId: 'bulk_csv',
      summary: `Nhập CSV vào Firestore: thêm ${createdCount} món, cập nhật ${updatedCount} món`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'foods');
  }

  return {
    dryRun: false,
    totalRows: previewRows.length,
    validCount: validRows.length,
    errorCount,
    createdCount,
    updatedCount,
    rows: previewRows,
  };
}

export async function fetchAdminUsers(
  user: User,
  params?: { search?: string; status?: 'all' | 'active' | 'locked' }
): Promise<{ items: AdminUserSummary[] }> {
  const [fsUsers, serverRes] = await Promise.all([
    listUserDirectoryFromFirestore(),
    adminFetch<{ items: AdminUserSummary[] }>(user, '/api/admin/users').catch(() => ({
      items: [] as AdminUserSummary[],
    })),
  ]);

  const merged = new Map<string, AdminUserSummary>();
  for (const s of serverRes.items) merged.set(s.uid, s);
  for (const f of fsUsers) {
    const prev = merged.get(f.uid);
    merged.set(f.uid, {
      ...f,
      aiUsedToday: prev?.aiUsedToday ?? f.aiUsedToday,
    });
  }

  const q = (params?.search || '').trim().toLowerCase();
  const status = params?.status || 'all';
  const items = Array.from(merged.values())
    .filter((u) => {
      if (status !== 'all' && u.status !== status) return false;
      if (q && !`${u.uid} ${u.email}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

  return { items };
}

export async function toggleAdminUserLock(
  user: User,
  uid: string,
  locked: boolean
): Promise<{ ok: boolean; user: AdminUserSummary; note?: string }> {
  if (uid === user.uid) {
    throw new Error('Không thể tự khóa tài khoản admin đang đăng nhập.');
  }

  const path = `userDirectory/${uid}`;
  const ref = doc(db, 'userDirectory', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const nextStatus = locked ? 'locked' : 'active';
      await updateDoc(ref, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const role = await getActorRole(user);
      await appendAuditLogToFirestore(user, role, {
        action: locked ? 'user_locked' : 'user_unlocked',
        targetType: 'user',
        targetId: uid,
        summary: `${locked ? 'Khóa' : 'Mở khóa'} quyền AI/truy cập cho tài khoản ${
          String(snap.data().email || uid)
        }`,
      });

      // Best-effort server lock sync
      void adminFetch(user, `/api/admin/users/${encodeURIComponent(uid)}/toggle-lock`, {
        method: 'POST',
        body: JSON.stringify({ locked }),
      }).catch(() => undefined);

      const d = snap.data() as Record<string, unknown>;
      return {
        ok: true,
        user: {
          uid,
          email: String(d.email || ''),
          registeredAt: new Date().toISOString(),
          lastActiveAt: String(d.lastActiveAt || new Date().toISOString()),
          status: nextStatus,
          aiUsedToday: 0,
          onboardingCompleted: Boolean(d.onboardingCompleted),
        },
        note: 'Đã cập nhật trạng thái trên Firestore.',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return adminFetch(user, `/api/admin/users/${encodeURIComponent(uid)}/toggle-lock`, {
    method: 'POST',
    body: JSON.stringify({ locked }),
  });
}

export function sendAdminUserPasswordReset(
  user: User,
  uid: string,
  email?: string
): Promise<{ ok: boolean; message: string }> {
  return adminFetch(
    user,
    `/api/admin/users/${encodeURIComponent(uid)}/reset-password`,
    {
      method: 'POST',
      body: JSON.stringify({ email }),
    }
  );
}

export async function processAdminUserDeletion(
  user: User,
  uid: string
): Promise<{
  ok: boolean;
  message: string;
  requiresCloudFunctionForFirestoreStorage?: boolean;
}> {
  if (uid === user.uid) {
    throw new Error('Không thể tự xóa tài khoản admin đang đăng nhập.');
  }

  const nowIso = new Date().toISOString();
  try {
    const ref = doc(db, 'userDirectory', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status: 'locked',
        deletionRequestedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    }
    const role = await getActorRole(user);
    await appendAuditLogToFirestore(user, role, {
      action: 'user_data_deletion_processed',
      targetType: 'user',
      targetId: uid,
      summary: `Đánh dấu yêu cầu xóa dữ liệu người dùng ${uid} trên Firestore`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userDirectory/${uid}`);
  }

  return adminFetch<{
    ok: boolean;
    message: string;
    requiresCloudFunctionForFirestoreStorage?: boolean;
  }>(user, `/api/admin/users/${encodeURIComponent(uid)}/delete-data`, {
    method: 'POST',
  }).catch(() => ({
    ok: true,
    message:
      'Đã khóa quyền truy cập và ghi nhận xóa trên userDirectory Firestore. (Starter Tier: dữ liệu cá nhân /users/{uid} chỉ chủ tài khoản hoặc Cloud Function Blaze mới xóa trực tiếp được).',
    requiresCloudFunctionForFirestoreStorage: true,
  }));
}

export async function fetchAdminAuditLogs(
  _user: User,
  params?:
    | number
    | {
        limit?: number;
        targetType?: string;
        actorRole?: string;
        search?: string;
      }
): Promise<{ items: AuditLogRecord[] }> {
  const maxLimit = typeof params === 'number' ? params : params?.limit || 200;
  const all = await listAuditLogsFromFirestore(maxLimit);
  if (typeof params === 'number' || !params) {
    return { items: all };
  }

  const q = (params.search || '').trim().toLowerCase();
  const filtered = all.filter((log) => {
    if (params.targetType && params.targetType !== 'all' && log.targetType !== params.targetType) {
      return false;
    }
    if (params.actorRole && params.actorRole !== 'all' && log.actorRole !== params.actorRole) {
      return false;
    }
    if (q) {
      const hay = `${log.actorEmail} ${log.action} ${log.targetId} ${log.summary}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { items: filtered };
}

export async function downloadAdminAuditLogsCsv(
  _user: User,
  limitCount: number = 500
): Promise<void> {
  const logs = await listAuditLogsFromFirestore(limitCount);
  const headers = [
    'id',
    'createdAt',
    'actorEmail',
    'actorRole',
    'action',
    'targetType',
    'targetId',
    'summary',
  ];
  const lines = [headers.join(',')];
  for (const log of logs) {
    lines.push(
      [
        log.id,
        log.createdAt,
        log.actorEmail,
        log.actorRole,
        log.action,
        log.targetType,
        log.targetId,
        log.summary,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }
  triggerCsvDownload(
    lines.join('\n'),
    `bep-macro-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export async function fetchAdminAIConfig(
  user: User
): Promise<{ config: AIRuntimeConfig }> {
  const fsCfg = await readAISettingsFromFirestore();
  if (fsCfg) return { config: fsCfg };
  return adminFetch<{ config: AIRuntimeConfig }>(user, '/api/admin/config/ai').catch(
    () => ({ config: DEFAULT_AI_SETTINGS })
  );
}

export async function updateAdminAIConfig(
  user: User,
  patch: Partial<AIRuntimeConfig>
): Promise<{ config: AIRuntimeConfig }> {
  const current = (await readAISettingsFromFirestore()) || DEFAULT_AI_SETTINGS;
  const merged: AIRuntimeConfig = {
    ...current,
    ...patch,
  };
  const saved = await writeAISettingsToFirestore(user, merged);

  const pub = await readPublicAppConfigFromFirestore();
  await writePublicAppConfigToFirestore(user, {
    aiEnabled: saved.aiEnabled,
    aiDisabledMessage: saved.aiDisabledMessage,
    announcements: pub?.allAnnouncements || [],
    landingCms: pub?.landingCms || DEFAULT_LANDING_CMS,
    deletedFoodIds: pub?.deletedFoodIds || [],
  });

  const role = await getActorRole(user);
  await appendAuditLogToFirestore(user, role, {
    action: 'ai_config_updated',
    targetType: 'config',
    targetId: 'ai_runtime',
    summary: `AI ${saved.aiEnabled ? 'BẬT' : 'TẮT'} · ${saved.dailyLimitAccount} lượt/user, ${saved.dailyLimitGuest} lượt/khách`,
  });

  // Sync live server AI proxy bounds best-effort
  void adminFetch(user, '/api/admin/config/ai', {
    method: 'PUT',
    body: JSON.stringify(saved),
  }).catch(() => undefined);

  return { config: saved };
}

export async function fetchAdminAnnouncements(
  user: User
): Promise<{ items: SystemAnnouncement[] }> {
  const pub = await readPublicAppConfigFromFirestore();
  if (pub) return { items: pub.allAnnouncements };
  return adminFetch<{ items: SystemAnnouncement[] }>(
    user,
    '/api/admin/announcements'
  ).catch(() => ({ items: [] }));
}

export async function saveAdminAnnouncement(
  user: User,
  payload: Partial<SystemAnnouncement> & { title: string; message: string }
): Promise<{ item: SystemAnnouncement; items: SystemAnnouncement[] }> {
  const pub = await readPublicAppConfigFromFirestore();
  const list = [...(pub?.allAnnouncements || [])];
  const id = payload.id || createFirestoreSafeId('ann');
  const nextItem: SystemAnnouncement = {
    id,
    title: payload.title.trim().slice(0, 140),
    message: payload.message.trim().slice(0, 400),
    tone: payload.tone || 'info',
    target: payload.target || 'all',
    enabled: payload.enabled !== false,
    ...(payload.ctaLabel ? { ctaLabel: payload.ctaLabel.trim().slice(0, 50) } : {}),
    ...(payload.ctaUrl ? { ctaUrl: payload.ctaUrl.trim().slice(0, 300) } : {}),
    updatedAt: new Date().toISOString(),
  };

  const idx = list.findIndex((a) => a.id === id);
  if (idx >= 0) {
    list[idx] = nextItem;
  } else {
    list.unshift(nextItem);
  }
  const sanitizedList = sanitizeAnnouncementList(list);

  await writePublicAppConfigToFirestore(user, {
    aiEnabled: pub?.aiEnabled ?? true,
    aiDisabledMessage:
      pub?.aiDisabledMessage ?? DEFAULT_AI_SETTINGS.aiDisabledMessage,
    announcements: sanitizedList,
    landingCms: pub?.landingCms || DEFAULT_LANDING_CMS,
    deletedFoodIds: pub?.deletedFoodIds || [],
  });

  const role = await getActorRole(user);
  await appendAuditLogToFirestore(user, role, {
    action: idx >= 0 ? 'announcement_updated' : 'announcement_created',
    targetType: 'config',
    targetId: id,
    summary: `Lưu banner thông báo "${nextItem.title}"`,
  });

  return { item: nextItem, items: sanitizedList };
}

export async function deleteAdminAnnouncement(
  user: User,
  id: string
): Promise<{ ok: boolean; items: SystemAnnouncement[] }> {
  const pub = await readPublicAppConfigFromFirestore();
  const nextList = (pub?.allAnnouncements || []).filter((a) => a.id !== id);
  await writePublicAppConfigToFirestore(user, {
    aiEnabled: pub?.aiEnabled ?? true,
    aiDisabledMessage:
      pub?.aiDisabledMessage ?? DEFAULT_AI_SETTINGS.aiDisabledMessage,
    announcements: nextList,
    landingCms: pub?.landingCms || DEFAULT_LANDING_CMS,
    deletedFoodIds: pub?.deletedFoodIds || [],
  });

  const role = await getActorRole(user);
  await appendAuditLogToFirestore(user, role, {
    action: 'announcement_deleted',
    targetType: 'config',
    targetId: id,
    summary: `Xóa banner thông báo ${id}`,
  });

  return { ok: true, items: nextList };
}

export async function fetchAdminLandingCms(
  user: User
): Promise<{ cms: LandingCmsContent }> {
  const pub = await readPublicAppConfigFromFirestore();
  if (pub) return { cms: pub.landingCms };
  return adminFetch<{ cms: LandingCmsContent }>(
    user,
    '/api/admin/landing-cms'
  ).catch(() => ({ cms: DEFAULT_LANDING_CMS }));
}

export async function updateAdminLandingCms(
  user: User,
  cms: Partial<LandingCmsContent>
): Promise<{ cms: LandingCmsContent }> {
  const pub = await readPublicAppConfigFromFirestore();
  const merged = sanitizeLandingCmsPayload({
    ...(pub?.landingCms || DEFAULT_LANDING_CMS),
    ...cms,
    hero: {
      ...(pub?.landingCms?.hero || DEFAULT_LANDING_CMS.hero),
      ...(cms.hero || {}),
    },
  });

  await writePublicAppConfigToFirestore(user, {
    aiEnabled: pub?.aiEnabled ?? true,
    aiDisabledMessage:
      pub?.aiDisabledMessage ?? DEFAULT_AI_SETTINGS.aiDisabledMessage,
    announcements: pub?.allAnnouncements || [],
    landingCms: merged,
    deletedFoodIds: pub?.deletedFoodIds || [],
  });

  const role = await getActorRole(user);
  await appendAuditLogToFirestore(user, role, {
    action: 'landing_cms_updated',
    targetType: 'config',
    targetId: 'landing_cms',
    summary: `Cập nhật Landing CMS (${merged.gallery.length} món, ${merged.faqs.length} FAQ)`,
  });

  return { cms: merged };
}

export async function resetAdminLandingCms(
  user: User
): Promise<{ cms: LandingCmsContent }> {
  const pub = await readPublicAppConfigFromFirestore();
  const restored = sanitizeLandingCmsPayload(DEFAULT_LANDING_CMS);

  await writePublicAppConfigToFirestore(user, {
    aiEnabled: pub?.aiEnabled ?? true,
    aiDisabledMessage:
      pub?.aiDisabledMessage ?? DEFAULT_AI_SETTINGS.aiDisabledMessage,
    announcements: pub?.allAnnouncements || [],
    landingCms: restored,
    deletedFoodIds: pub?.deletedFoodIds || [],
  });

  const role = await getActorRole(user);
  await appendAuditLogToFirestore(user, role, {
    action: 'landing_cms_reset',
    targetType: 'config',
    targetId: 'landing_cms',
    summary: 'Khôi phục Landing CMS về mặc định',
  });

  return { cms: restored };
}

export async function fetchAdminMonthlyReport(
  user: User,
  month?: string
): Promise<{ report: AdminMonthlyReport }> {
  const targetMonth =
    month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
      ? month
      : new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7);

  const [srv, users, reports, feedbackItems] = await Promise.all([
    adminFetch<{ report: AdminMonthlyReport }>(
      user,
      `/api/admin/reports/monthly?month=${encodeURIComponent(targetMonth)}`
    ).catch(() => null),
    listUserDirectoryFromFirestore().catch(() => [] as AdminUserSummary[]),
    listFoodReportsFromFirestore('all').catch(() => [] as FoodReportRecord[]),
    listFeedbackFromFirestore().catch(() => [] as AdminFeedbackRecord[]),
  ]);

  const [yearNum, monthNum] = targetMonth.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
  const base = srv?.report;
  const baseDaysMap = new Map((base?.days || []).map((d) => [d.dateKey, d]));

  const days: AdminMonthlyReport['days'] = [];
  let daysWithActivity = 0;
  let totalNewUsers = 0;
  let sumDau = 0;
  let peakDau = 0;
  let totalMealsLogged = 0;
  let totalAiCalls = 0;
  let totalOnboardingCompleted = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${targetMonth}-${String(d).padStart(2, '0')}`;
    const baseDay = baseDaysMap.get(dateKey);
    const fsNewUsers = users.filter((u) => u.registeredAt.startsWith(dateKey)).length;
    const fsActiveUsers = users.filter((u) => u.lastActiveAt.startsWith(dateKey)).length;
    const fsOnboarded = users.filter(
      (u) => u.onboardingCompleted && u.registeredAt.startsWith(dateKey)
    ).length;

    const newUsers = Math.max(baseDay?.newUsers ?? 0, fsNewUsers);
    const activeUsers = Math.max(baseDay?.activeUsers ?? 0, fsActiveUsers);
    const mealsLogged = baseDay?.mealsLogged ?? 0;
    const aiCalls = baseDay?.aiCalls ?? 0;
    const onboardingCompleted = Math.max(baseDay?.onboardingCompleted ?? 0, fsOnboarded);

    if (activeUsers > 0 || mealsLogged > 0 || aiCalls > 0 || newUsers > 0) {
      daysWithActivity++;
    }
    totalNewUsers += newUsers;
    sumDau += activeUsers;
    if (activeUsers > peakDau) peakDau = activeUsers;
    totalMealsLogged += mealsLogged;
    totalAiCalls += aiCalls;
    totalOnboardingCompleted += onboardingCompleted;

    days.push({
      dateKey,
      newUsers,
      activeUsers,
      mealsLogged,
      aiCalls,
      onboardingCompleted,
    });
  }

  const monthReports = reports.filter((r) => r.createdAt.startsWith(targetMonth));
  const monthFeedback = feedbackItems.filter((f) => f.createdAt.startsWith(targetMonth));

  return {
    report: {
      month: targetMonth,
      summary: {
        daysWithActivity: Math.max(daysWithActivity, base?.summary.daysWithActivity ?? 0),
        totalNewUsers: Math.max(totalNewUsers, base?.summary.totalNewUsers ?? 0),
        avgDau:
          daysWithActivity > 0
            ? Math.round((sumDau / daysWithActivity) * 10) / 10
            : base?.summary.avgDau ?? 0,
        peakDau: Math.max(peakDau, base?.summary.peakDau ?? 0),
        totalMealsLogged: Math.max(totalMealsLogged, base?.summary.totalMealsLogged ?? 0),
        totalAiCalls: Math.max(totalAiCalls, base?.summary.totalAiCalls ?? 0),
        totalOnboardingCompleted: Math.max(
          totalOnboardingCompleted,
          base?.summary.totalOnboardingCompleted ?? 0
        ),
        feedbackCreated: Math.max(monthFeedback.length, base?.summary.feedbackCreated ?? 0),
        foodReportsCreated: Math.max(
          monthReports.length,
          base?.summary.foodReportsCreated ?? 0
        ),
      },
      days,
    },
  };
}

export async function downloadAdminMonthlyReportCsv(
  user: User,
  month: string
): Promise<void> {
  const { report } = await fetchAdminMonthlyReport(user, month);
  const rows: (string | number)[][] = [
    ['Chi so tong hop thang', report.month],
    ['So ngay co hoat dong', report.summary.daysWithActivity],
    ['Tong nguoi dung moi', report.summary.totalNewUsers],
    ['DAU trung binh', report.summary.avgDau],
    ['DAU dinh cao', report.summary.peakDau],
    ['Tong luot ghi bua an', report.summary.totalMealsLogged],
    ['Tong luot goi AI', report.summary.totalAiCalls],
    ['Tong hoan tat onboarding', report.summary.totalOnboardingCompleted],
    ['Gop y moi trong thang', report.summary.feedbackCreated],
    ['Bao cao sai so lieu moi', report.summary.foodReportsCreated],
    [],
    ['Ngay', 'Dang ky moi', 'Hoat dong (DAU)', 'Bua an ghi', 'Luot AI', 'Xong Onboarding'],
    ...report.days.map((d) => [
      d.dateKey,
      d.newUsers,
      d.activeUsers,
      d.mealsLogged,
      d.aiCalls,
      d.onboardingCompleted,
    ]),
  ];
  const csv = rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
  triggerCsvDownload(csv, `bep-macro-monthly-${report.month}.csv`);
}
