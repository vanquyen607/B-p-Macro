import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_LANDING_CMS } from '../data/landingDefaults';
import { VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import {
  AdminFeedbackRecord,
  AdminFeedbackStatus,
  AdminUserSummary,
  AIRuntimeConfig,
  AuditLogRecord,
  FoodReportRecord,
  LandingCmsContent,
  PublicRuntimeConfig,
  SystemAnnouncement,
  VietnameseFood,
} from '../types/nutrition';
import { sanitizeImageSrc, sanitizeNavigationHref } from '../utils/urlSafety';

export const DEFAULT_AI_SETTINGS: AIRuntimeConfig = {
  aiEnabled: true,
  aiDisabledMessage:
    'Tính năng AI đang tạm nghỉ để bảo trì. Bạn vẫn có thể chọn món từ thư viện hoặc nhập tay miễn phí.',
  dailyLimitAccount: 10,
  dailyLimitGuest: 3,
  minCooldownMs: 3000,
  burstMaxRequests: 8,
};

export function createFirestoreSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function toIsoString(val: unknown, fallback?: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      // ignore
    }
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallback ?? new Date().toISOString();
}

export function sanitizeFoodForFirestore(
  input: Partial<VietnameseFood> & { id: string }
): Record<string, unknown> {
  const id = String(input.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const mealTypes = Array.isArray(input.mealTypes) && input.mealTypes.length > 0
    ? input.mealTypes.slice(0, 4).map((m) => String(m).slice(0, 20))
    : ['lunch', 'dinner'];
  const tags = Array.isArray(input.tags)
    ? input.tags.slice(0, 8).map((t) => String(t).slice(0, 30))
    : [];
  const dietFlags = Array.isArray(input.dietFlags)
    ? input.dietFlags.slice(0, 10).map((d) => String(d).slice(0, 30))
    : [];
  const allergens = Array.isArray(input.allergens)
    ? input.allergens.slice(0, 15).map((a) => String(a).slice(0, 40))
    : [];
  const ingredients = Array.isArray(input.ingredients)
    ? input.ingredients.slice(0, 40).map((ing) => ({
        name: String(ing.name || 'Nguyên liệu').slice(0, 120),
        amount: Math.max(0, Number(ing.amount) || 0),
        unit: String(ing.unit || 'g').slice(0, 30),
        category: ing.category || 'Gia vị & Khác',
      }))
    : [];
  const recipeSteps = Array.isArray(input.recipeSteps)
    ? input.recipeSteps.slice(0, 20).map((s) => String(s).slice(0, 400))
    : [];
  const imageUrl = (sanitizeImageSrc(input.imageUrl, '') || '').slice(0, 500);

  return {
    id,
    name: String(input.name || 'Món ăn').trim().slice(0, 140),
    shortDesc: String(input.shortDesc || '').trim().slice(0, 300),
    mealTypes,
    tags,
    dietFlags,
    allergens,
    ingredients,
    recipeSteps,
    ...(imageUrl ? { imageUrl } : {}),
    servingLabel: String(input.servingLabel || '1 phần').trim().slice(0, 80),
    servingGrams: Math.max(1, Math.min(5000, Math.round(Number(input.servingGrams) || 100))),
    calories: Math.max(0, Math.min(5000, Math.round(Number(input.calories) || 0))),
    protein: Math.max(0, Math.min(500, Math.round(Number(input.protein) || 0))),
    carbs: Math.max(0, Math.min(800, Math.round(Number(input.carbs) || 0))),
    fat: Math.max(0, Math.min(400, Math.round(Number(input.fat) || 0))),
    source: String(input.source || 'Bếp Macro').trim().slice(0, 100),
    verificationStatus:
      input.verificationStatus === 'verified' ? 'verified' : 'estimated',
    hidden: Boolean(input.hidden),
  };
}

function docToVietnameseFood(data: Record<string, unknown>, docId: string): VietnameseFood {
  return {
    id: String(data.id || docId),
    name: String(data.name || ''),
    shortDesc: String(data.shortDesc || ''),
    mealTypes: (Array.isArray(data.mealTypes) ? data.mealTypes : ['lunch']) as VietnameseFood['mealTypes'],
    tags: (Array.isArray(data.tags) ? data.tags.map(String) : []) as VietnameseFood['tags'],
    dietFlags: (Array.isArray(data.dietFlags) ? data.dietFlags : ['normal']) as VietnameseFood['dietFlags'],
    allergens: (Array.isArray(data.allergens) ? data.allergens : []) as VietnameseFood['allergens'],
    ingredients: (Array.isArray(data.ingredients) ? data.ingredients : []) as VietnameseFood['ingredients'],
    recipeSteps: Array.isArray(data.recipeSteps) ? data.recipeSteps.map(String) : [],
    imageUrl: sanitizeImageSrc(typeof data.imageUrl === 'string' ? data.imageUrl : '', '') || '',
    servingLabel: String(data.servingLabel || '1 phần'),
    servingGrams: Number(data.servingGrams) || 100,
    calories: Number(data.calories) || 0,
    protein: Number(data.protein) || 0,
    carbs: Number(data.carbs) || 0,
    fat: Number(data.fat) || 0,
    source: String(data.source || 'Bếp Macro'),
    verificationStatus:
      data.verificationStatus === 'verified' ? 'verified' : 'estimated',
    hidden: Boolean(data.hidden),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function sanitizeLandingCmsPayload(raw: Partial<LandingCmsContent>): LandingCmsContent {
  const hero = {
    badgeText: String(raw.hero?.badgeText || DEFAULT_LANDING_CMS.hero.badgeText).slice(0, 120),
    headline: String(raw.hero?.headline || DEFAULT_LANDING_CMS.hero.headline).slice(0, 200),
    subheadline: String(raw.hero?.subheadline || DEFAULT_LANDING_CMS.hero.subheadline).slice(0, 400),
    primaryCtaText: String(raw.hero?.primaryCtaText || DEFAULT_LANDING_CMS.hero.primaryCtaText).slice(0, 60),
    secondaryCtaText: String(raw.hero?.secondaryCtaText || DEFAULT_LANDING_CMS.hero.secondaryCtaText).slice(0, 60),
  };
  const gallery = (
    Array.isArray(raw.gallery) && raw.gallery.length > 0
      ? raw.gallery
      : DEFAULT_LANDING_CMS.gallery
  )
    .slice(0, 12)
    .map((g, idx) => ({
      id: String(g.id || `gallery_${idx + 1}`).slice(0, 64),
      name: String(g.name || 'Món Việt').slice(0, 140),
      serving: String(g.serving || '1 phần').slice(0, 60),
      calories: Math.max(0, Math.min(5000, Math.round(Number(g.calories) || 0))),
      protein: Math.max(0, Math.min(500, Math.round(Number(g.protein) || 0))),
      carbs: Math.max(0, Math.min(800, Math.round(Number(g.carbs) || 0))),
      fat: Math.max(0, Math.min(400, Math.round(Number(g.fat) || 0))),
      imageUrl: (
        sanitizeImageSrc(
          g.imageUrl,
          DEFAULT_LANDING_CMS.gallery[0]?.imageUrl || ''
        ) || ''
      ).slice(0, 500),
      alt: String(g.alt || g.name || 'Món Việt').slice(0, 140),
    }));
  const faqs = (
    Array.isArray(raw.faqs) && raw.faqs.length > 0
      ? raw.faqs
      : DEFAULT_LANDING_CMS.faqs
  )
    .slice(0, 20)
    .map((f, idx) => ({
      id: String(f.id || `faq_${idx + 1}`).slice(0, 64),
      q: String(f.q || '').slice(0, 240),
      a: String(f.a || '').slice(0, 1200),
    }))
    .filter((f) => f.q.trim().length > 0);

  return {
    hero,
    gallery,
    faqs,
    updatedAt: new Date().toISOString(),
  };
}

export function sanitizeAnnouncementList(items: SystemAnnouncement[]): SystemAnnouncement[] {
  return items.slice(0, 20).map((a) => {
    const safeCtaUrl = a.ctaUrl ? sanitizeNavigationHref(a.ctaUrl) : undefined;
    return {
      id: String(a.id || createFirestoreSafeId('ann')).slice(0, 80),
      title: String(a.title || '').trim().slice(0, 140),
      message: String(a.message || '').trim().slice(0, 400),
      tone: a.tone === 'warning' || a.tone === 'success' ? a.tone : 'info',
      target: a.target === 'landing' || a.target === 'app' ? a.target : 'all',
      enabled: Boolean(a.enabled),
      ...(a.ctaLabel ? { ctaLabel: String(a.ctaLabel).trim().slice(0, 50) } : {}),
      ...(safeCtaUrl ? { ctaUrl: safeCtaUrl.slice(0, 300) } : {}),
      updatedAt: toIsoString(a.updatedAt),
    };
  });
}

export async function readPublicAppConfigFromFirestore(): Promise<
  (PublicRuntimeConfig & { deletedFoodIds: string[]; allAnnouncements: SystemAnnouncement[] }) | null
> {
  const path = 'appConfig/public';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'public'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const allAnnouncements = sanitizeAnnouncementList(
      Array.isArray(data.announcements) ? (data.announcements as SystemAnnouncement[]) : []
    );
    const landingCms = sanitizeLandingCmsPayload(
      (data.landingCms as Partial<LandingCmsContent>) || DEFAULT_LANDING_CMS
    );
    landingCms.updatedAt = toIsoString(data.updatedAt, landingCms.updatedAt);

    return {
      aiEnabled: data.aiEnabled !== false,
      aiDisabledMessage: String(
        data.aiDisabledMessage || DEFAULT_AI_SETTINGS.aiDisabledMessage
      ),
      announcements: allAnnouncements.filter((a) => a.enabled),
      allAnnouncements,
      landingCms,
      deletedFoodIds: Array.isArray(data.deletedFoodIds)
        ? data.deletedFoodIds.map(String)
        : [],
    };
  } catch (error) {
    // Public config might be offline or missing; log structured context for permission errors
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function writePublicAppConfigToFirestore(
  user: User,
  next: {
    aiEnabled: boolean;
    aiDisabledMessage: string;
    announcements: SystemAnnouncement[];
    landingCms: LandingCmsContent;
    deletedFoodIds: string[];
  }
): Promise<void> {
  const path = 'appConfig/public';
  const ref = doc(db, 'appConfig', 'public');
  const payload = {
    aiEnabled: Boolean(next.aiEnabled),
    aiDisabledMessage: String(
      next.aiDisabledMessage || DEFAULT_AI_SETTINGS.aiDisabledMessage
    ).slice(0, 300),
    announcements: sanitizeAnnouncementList(next.announcements),
    landingCms: sanitizeLandingCmsPayload(next.landingCms),
    deletedFoodIds: Array.from(new Set(next.deletedFoodIds.map(String))).slice(0, 200),
    updatedByEmail: (user.email || '').slice(0, 150),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, { id: 'public', ...payload });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureBuiltInFoodsSeededInFirestore(): Promise<VietnameseFood[]> {
  const path = 'foods';
  try {
    const snap = await getDocs(collection(db, 'foods'));
    if (!snap.empty) {
      return snap.docs.map((d) =>
        docToVietnameseFood(d.data() as Record<string, unknown>, d.id)
      );
    }

    const batch = writeBatch(db);
    for (const food of VIETNAMESE_FOODS) {
      const sanitized = sanitizeFoodForFirestore({ ...food, id: food.id });
      batch.set(doc(db, 'foods', String(sanitized.id)), {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const seededSnap = await getDocs(collection(db, 'foods'));
    return seededSnap.docs.map((d) =>
      docToVietnameseFood(d.data() as Record<string, unknown>, d.id)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicFoodsFromFirestore(): Promise<VietnameseFood[] | null> {
  const path = 'foods';
  try {
    const foodsSnap = await getDocs(
      query(collection(db, 'foods'), where('hidden', '==', false))
    );
    if (foodsSnap.empty) {
      // Fallback to built-in 68 dishes until Admin seeds/manages Firestore /foods
      return VIETNAMESE_FOODS;
    }

    return foodsSnap.docs.map((d) =>
      docToVietnameseFood(d.data() as Record<string, unknown>, d.id)
    );
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return null;
  }
}

export async function fetchAllFoodsForAdminFromFirestore(): Promise<{
  foods: VietnameseFood[];
}> {
  const foods = await ensureBuiltInFoodsSeededInFirestore();
  return { foods };
}

export async function appendAuditLogToFirestore(
  user: User,
  actorRole: 'admin' | 'editor',
  entry: {
    action: string;
    targetType: AuditLogRecord['targetType'];
    targetId: string;
    summary: string;
  }
): Promise<AuditLogRecord> {
  const id = createFirestoreSafeId('log');
  const path = `auditLogs/${id}`;
  const docPayload = {
    id,
    actorUid: user.uid,
    actorEmail: (user.email || '').slice(0, 150),
    actorRole,
    action: entry.action.slice(0, 60),
    targetType: entry.targetType,
    targetId: entry.targetId.slice(0, 128),
    summary: entry.summary.slice(0, 300),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'auditLogs', id), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id,
    actorUid: user.uid,
    actorEmail: docPayload.actorEmail,
    actorRole,
    action: docPayload.action,
    targetType: docPayload.targetType,
    targetId: docPayload.targetId,
    summary: docPayload.summary,
    createdAt: new Date().toISOString(),
  };
}

export async function submitFoodReportToFirestore(
  user: User,
  params: {
    food: VietnameseFood;
    reason: string;
    suggestedCorrection?: string;
  }
): Promise<{ id: string; message: string }> {
  const id = createFirestoreSafeId('frep');
  const path = `foodReports/${id}`;
  const payload = {
    id,
    reporterUid: user.uid,
    ...(user.email ? { reporterEmail: user.email.slice(0, 150) } : {}),
    reporterType: 'account' as const,
    foodId: params.food.id.slice(0, 128),
    foodName: params.food.name.slice(0, 140),
    currentSnapshot: {
      servingLabel: String(params.food.servingLabel || '1 phần').slice(0, 80),
      servingGrams: Math.max(1, Math.round(Number(params.food.servingGrams) || 100)),
      calories: Math.max(0, Math.round(Number(params.food.calories) || 0)),
      protein: Math.max(0, Math.round(Number(params.food.protein) || 0)),
      carbs: Math.max(0, Math.round(Number(params.food.carbs) || 0)),
      fat: Math.max(0, Math.round(Number(params.food.fat) || 0)),
    },
    reason: params.reason.trim().slice(0, 600),
    ...(params.suggestedCorrection?.trim()
      ? { suggestedCorrection: params.suggestedCorrection.trim().slice(0, 400) }
      : {}),
    status: 'open' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'foodReports', id), payload);
    return {
      id,
      message: 'Đã lưu báo cáo số liệu sai lên Firestore để quản trị viên duyệt.',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitFeedbackToFirestore(
  user: User,
  payload: {
    category: 'bug' | 'feature' | 'food_data' | 'other';
    title: string;
    message: string;
    contactEmail?: string;
    diagnostics?: {
      route?: string;
      viewport?: string;
      userAgent?: string;
      appMode?: string;
    };
  }
): Promise<{ id: string; message: string }> {
  const id = createFirestoreSafeId('fb');
  const path = `feedback/${id}`;
  const contact = (payload.contactEmail || user.email || '').trim().slice(0, 150);

  const docData: Record<string, unknown> = {
    id,
    reporterUid: user.uid,
    actorKey: `uid:${user.uid}`.slice(0, 140),
    category: payload.category,
    title: payload.title.trim().slice(0, 120),
    message: payload.message.trim().slice(0, 1500),
    ...(contact ? { contactEmail: contact } : {}),
    status: 'new',
    ...(payload.diagnostics
      ? {
          diagnostics: {
            ...(payload.diagnostics.route
              ? { route: String(payload.diagnostics.route).slice(0, 100) }
              : {}),
            ...(payload.diagnostics.viewport
              ? { viewport: String(payload.diagnostics.viewport).slice(0, 60) }
              : {}),
            ...(payload.diagnostics.userAgent
              ? { userAgent: String(payload.diagnostics.userAgent).slice(0, 260) }
              : {}),
            ...(payload.diagnostics.appMode
              ? { appMode: String(payload.diagnostics.appMode).slice(0, 60) }
              : {}),
          },
        }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'feedback', id), docData);
    return {
      id,
      message: 'Cảm ơn bạn! Góp ý đã được lưu trực tiếp lên Firestore.',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncUserDirectoryToFirestore(
  user: User,
  options: {
    displayName?: string;
    onboardingCompleted?: boolean;
    deletionRequestedAt?: string;
  } = {}
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `userDirectory/${user.uid}`;
  const ref = doc(db, 'userDirectory', user.uid);
  const nowIso = new Date().toISOString();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || '').slice(0, 150),
        displayName: (options.displayName || user.displayName || 'Bạn tập').slice(0, 80),
        status: 'active',
        onboardingCompleted: Boolean(options.onboardingCompleted),
        lastActiveAt: nowIso,
        ...(options.deletionRequestedAt
          ? { deletionRequestedAt: options.deletionRequestedAt.slice(0, 40) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const patch: Record<string, unknown> = {
        email: (user.email || '').slice(0, 150),
        lastActiveAt: nowIso,
        updatedAt: serverTimestamp(),
      };
      if (options.displayName !== undefined || user.displayName) {
        patch.displayName = (options.displayName || user.displayName || 'Bạn tập').slice(0, 80);
      }
      if (options.onboardingCompleted !== undefined) {
        patch.onboardingCompleted = Boolean(options.onboardingCompleted);
      }
      if (options.deletionRequestedAt) {
        patch.deletionRequestedAt = options.deletionRequestedAt.slice(0, 40);
      }
      await updateDoc(ref, patch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserDirectoryAndFeedbackOnSelfDelete(user: User): Promise<void> {
  if (!user.emailVerified) return;
  try {
    const fbSnap = await getDocs(
      query(collection(db, 'feedback'), where('reporterUid', '==', user.uid))
    );
    if (!fbSnap.empty) {
      const batch = writeBatch(db);
      fbSnap.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch {
    // ignore feedback cleanup errors during self-deletion
  }

  try {
    await deleteDoc(doc(db, 'userDirectory', user.uid));
  } catch {
    // ignore directory cleanup errors during self-deletion
  }
}

export async function listFoodReportsFromFirestore(
  status: 'all' | FoodReportRecord['status'] = 'all'
): Promise<FoodReportRecord[]> {
  const path = 'foodReports';
  try {
    const q =
      status === 'all'
        ? query(
            collection(db, 'foodReports'),
            where('status', 'in', ['open', 'resolved', 'rejected'])
          )
        : query(collection(db, 'foodReports'), where('status', '==', status));
    const snap = await getDocs(q);
    const items: FoodReportRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        foodId: String(data.foodId || ''),
        foodName: String(data.foodName || ''),
        currentSnapshot: (data.currentSnapshot as FoodReportRecord['currentSnapshot']) || {
          servingLabel: '1 phần',
          servingGrams: 100,
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
        },
        reporterType: data.reporterType === 'guest' ? 'guest' : 'account',
        reporterEmail: typeof data.reporterEmail === 'string' ? data.reporterEmail : undefined,
        reason: String(data.reason || ''),
        suggestedCorrection:
          typeof data.suggestedCorrection === 'string' ? data.suggestedCorrection : undefined,
        status: (data.status as FoodReportRecord['status']) || 'open',
        resolutionNote:
          typeof data.resolutionNote === 'string' ? data.resolutionNote : undefined,
        resolvedByEmail:
          typeof data.resolvedByEmail === 'string' ? data.resolvedByEmail : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listFeedbackFromFirestore(): Promise<AdminFeedbackRecord[]> {
  const path = 'feedback';
  try {
    const q = query(
      collection(db, 'feedback'),
      where('status', 'in', ['new', 'in_progress', 'done'])
    );
    const snap = await getDocs(q);
    const items: AdminFeedbackRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        actorKey: String(data.actorKey || ''),
        category: (data.category as AdminFeedbackRecord['category']) || 'other',
        title: String(data.title || ''),
        message: String(data.message || ''),
        contactEmail: typeof data.contactEmail === 'string' ? data.contactEmail : undefined,
        status: (data.status as AdminFeedbackStatus) || 'new',
        assigneeEmail:
          typeof data.assigneeEmail === 'string' ? data.assigneeEmail : undefined,
        internalNotes:
          typeof data.internalNotes === 'string' ? data.internalNotes : undefined,
        repliedAt: typeof data.repliedAt === 'string' ? data.repliedAt : undefined,
        replySummary:
          typeof data.replySummary === 'string' ? data.replySummary : undefined,
        diagnostics: data.diagnostics as AdminFeedbackRecord['diagnostics'],
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserDirectoryFromFirestore(): Promise<AdminUserSummary[]> {
  const path = 'userDirectory';
  try {
    const snap = await getDocs(
      query(collection(db, 'userDirectory'), where('status', 'in', ['active', 'locked']))
    );
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: String(data.uid || d.id),
          email: String(data.email || ''),
          registeredAt: toIsoString(data.createdAt),
          lastActiveAt: toIsoString(data.lastActiveAt || data.updatedAt),
          status: (data.status === 'locked' ? 'locked' : 'active') as 'active' | 'locked',
          aiUsedToday: 0,
          onboardingCompleted: Boolean(data.onboardingCompleted),
          deletionRequestedAt:
            typeof data.deletionRequestedAt === 'string'
              ? data.deletionRequestedAt
              : undefined,
        };
      })
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAuditLogsFromFirestore(
  maxItems: number = 200
): Promise<AuditLogRecord[]> {
  const path = 'auditLogs';
  try {
    const snap = await getDocs(
      query(
        collection(db, 'auditLogs'),
        where('targetType', 'in', ['food', 'food_report', 'feedback', 'user', 'config']),
        limit(Math.max(1, Math.min(500, maxItems)))
      )
    );
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          actorUid: String(data.actorUid || ''),
          actorEmail: String(data.actorEmail || ''),
          actorRole: (data.actorRole === 'editor' ? 'editor' : 'admin') as 'admin' | 'editor',
          action: String(data.action || ''),
          targetType: (data.targetType as AuditLogRecord['targetType']) || 'config',
          targetId: String(data.targetId || ''),
          summary: String(data.summary || ''),
          createdAt: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function readAISettingsFromFirestore(): Promise<AIRuntimeConfig | null> {
  const path = 'appConfig/aiSettings';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'aiSettings'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      aiEnabled: data.aiEnabled !== false,
      aiDisabledMessage: String(
        data.aiDisabledMessage || DEFAULT_AI_SETTINGS.aiDisabledMessage
      ),
      dailyLimitAccount: Number(data.dailyLimitAccount ?? DEFAULT_AI_SETTINGS.dailyLimitAccount),
      dailyLimitGuest: Number(data.dailyLimitGuest ?? DEFAULT_AI_SETTINGS.dailyLimitGuest),
      minCooldownMs: Number(data.minCooldownMs ?? DEFAULT_AI_SETTINGS.minCooldownMs),
      burstMaxRequests: Number(data.burstMaxRequests ?? DEFAULT_AI_SETTINGS.burstMaxRequests),
      updatedAt: toIsoString(data.updatedAt),
      updatedByEmail:
        typeof data.updatedByEmail === 'string' ? data.updatedByEmail : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function writeAISettingsToFirestore(
  user: User,
  cfg: AIRuntimeConfig
): Promise<AIRuntimeConfig> {
  const path = 'appConfig/aiSettings';
  const ref = doc(db, 'appConfig', 'aiSettings');
  const clamped = {
    aiEnabled: Boolean(cfg.aiEnabled),
    aiDisabledMessage: String(
      cfg.aiDisabledMessage || DEFAULT_AI_SETTINGS.aiDisabledMessage
    ).slice(0, 300),
    dailyLimitAccount: Math.max(0, Math.min(500, Math.round(Number(cfg.dailyLimitAccount) || 0))),
    dailyLimitGuest: Math.max(0, Math.min(100, Math.round(Number(cfg.dailyLimitGuest) || 0))),
    minCooldownMs: Math.max(500, Math.min(60000, Math.round(Number(cfg.minCooldownMs) || 3000))),
    burstMaxRequests: Math.max(1, Math.min(100, Math.round(Number(cfg.burstMaxRequests) || 8))),
    updatedByEmail: (user.email || '').slice(0, 150),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { id: 'aiSettings', ...clamped });
    } else {
      await updateDoc(ref, clamped);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    aiEnabled: clamped.aiEnabled,
    aiDisabledMessage: clamped.aiDisabledMessage,
    dailyLimitAccount: clamped.dailyLimitAccount,
    dailyLimitGuest: clamped.dailyLimitGuest,
    minCooldownMs: clamped.minCooldownMs,
    burstMaxRequests: clamped.burstMaxRequests,
    updatedAt: new Date().toISOString(),
    updatedByEmail: clamped.updatedByEmail,
  };
}

export { auth };
