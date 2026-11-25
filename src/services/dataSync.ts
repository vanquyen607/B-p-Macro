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
import {
  deleteObject,
  getDownloadURL,
  listAll,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import { deleteUser, User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  AIPhotoAnalysisResult,
  AIQuotaStatus,
  BarcodeProductResult,
  BodyProgressEntry,
  DailyLog,
  DailyMealPlan,
  ReminderSettings,
  UserProfile,
  WeeklyMealPlan,
} from '../types/nutrition';
import {
  createDefaultReminders,
  parseAndValidateBackupJSON,
} from '../utils/backup';
import { sanitizeCsvCell } from '../utils/urlSafety';

export { parseAndValidateBackupJSON };

const GUEST_STORAGE_KEY = 'bepmacro_guest_state_v1';
const PENDING_SYNC_KEY = 'bepmacro_pending_sync_v1';
const LOCAL_PHOTO_CACHE_KEY = 'bepmacro_private_photos_v1';
const GUEST_AI_TOKEN_KEY = 'bepmacro_guest_session_token_v1';
const PENDING_TERMS_KEY = 'bepmacro_terms_accepted_at_v1';

export function savePendingTermsAcceptedAt(iso: string): void {
  try {
    localStorage.setItem(PENDING_TERMS_KEY, iso.slice(0, 40));
  } catch {
    // ignore
  }
}

export function getPendingTermsAcceptedAt(): string | undefined {
  try {
    return localStorage.getItem(PENDING_TERMS_KEY) || undefined;
  } catch {
    return undefined;
  }
}

export function clearPendingTermsAcceptedAt(): void {
  try {
    localStorage.removeItem(PENDING_TERMS_KEY);
  } catch {
    // ignore
  }
}

export function getDefaultReminderSettings(uid: string = 'guest'): ReminderSettings {
  return createDefaultReminders(uid);
}

export interface LocalGuestStore {
  profile: UserProfile | null;
  logsByDate: Record<string, DailyLog>;
  plansByDate: Record<string, DailyMealPlan>;
  weeklyPlansByWeek: Record<string, WeeklyMealPlan>;
  bodyProgress: BodyProgressEntry[];
  reminderSettings: ReminderSettings;
}

export function loadGuestStore(): LocalGuestStore {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) {
      return {
        profile: null,
        logsByDate: {},
        plansByDate: {},
        weeklyPlansByWeek: {},
        bodyProgress: [],
        reminderSettings: getDefaultReminderSettings('guest'),
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalGuestStore>;
    return {
      profile: parsed.profile ?? null,
      logsByDate: parsed.logsByDate ?? {},
      plansByDate: parsed.plansByDate ?? {},
      weeklyPlansByWeek: parsed.weeklyPlansByWeek ?? {},
      bodyProgress: parsed.bodyProgress ?? [],
      reminderSettings:
        parsed.reminderSettings ?? getDefaultReminderSettings('guest'),
    };
  } catch {
    return {
      profile: null,
      logsByDate: {},
      plansByDate: {},
      weeklyPlansByWeek: {},
      bodyProgress: [],
      reminderSettings: getDefaultReminderSettings('guest'),
    };
  }
}

export function saveGuestStore(store: LocalGuestStore): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(store));
  } catch (e) {
    console.error('Không thể lưu dữ liệu cục bộ:', e);
  }
}

export function clearGuestStore(): void {
  localStorage.removeItem(GUEST_STORAGE_KEY);
  localStorage.removeItem(PENDING_SYNC_KEY);
  localStorage.removeItem(LOCAL_PHOTO_CACHE_KEY);
}

// Local encrypted-scope browser photo cache for offline/guest fallback
export function loadLocalPhotoCache(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_PHOTO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveLocalPhotoCache(entryId: string, dataUrl: string): void {
  try {
    const map = loadLocalPhotoCache();
    map[entryId] = dataUrl;
    try {
      localStorage.setItem(LOCAL_PHOTO_CACHE_KEY, JSON.stringify(map));
    } catch {
      // Evict oldest entries if browser localStorage quota is full
      const keys = Object.keys(map).filter((k) => k !== entryId).sort();
      while (keys.length > 0) {
        const oldest = keys.shift();
        if (oldest) delete map[oldest];
        try {
          localStorage.setItem(LOCAL_PHOTO_CACHE_KEY, JSON.stringify(map));
          return;
        } catch {
          // keep evicting
        }
      }
    }
  } catch (e) {
    console.error('Không thể lưu ảnh vào bộ nhớ trình duyệt:', e);
  }
}

export function removeLocalPhotoCache(entryId: string): void {
  try {
    const map = loadLocalPhotoCache();
    if (entryId in map) {
      delete map[entryId];
      localStorage.setItem(LOCAL_PHOTO_CACHE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore
  }
}

function sanitizeProfileFields(
  profile: UserProfile,
  email: string,
  displayName: string
) {
  return {
    email: (email || profile.email || '').slice(0, 150),
    displayName: (displayName || profile.displayName || 'Bạn tập').slice(0, 80),
    gender: profile.gender,
    age: Math.max(10, Math.min(110, Math.round(profile.age))),
    heightCm: Math.max(100, Math.min(250, Math.round(profile.heightCm))),
    weightKg: Math.max(30, Math.min(300, Number(profile.weightKg.toFixed(1)))),
    activityLevel: profile.activityLevel,
    goal: profile.goal,
    proteinPerKg: Math.max(
      1.8,
      Math.min(2.2, Number(profile.proteinPerKg.toFixed(1)))
    ),
    isPregnantOrNursing: Boolean(profile.isPregnantOrNursing),
    hasChronicCondition: Boolean(profile.hasChronicCondition),
    healthWarningAcknowledged: Boolean(profile.healthWarningAcknowledged),
    ...(profile.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate)
      ? { birthDate: profile.birthDate }
      : {}),
    ...(profile.termsAcceptedAt
      ? { termsAcceptedAt: String(profile.termsAcceptedAt).slice(0, 40) }
      : {}),
    ...(profile.bodyPhotoConsentAt
      ? { bodyPhotoConsentAt: String(profile.bodyPhotoConsentAt).slice(0, 40) }
      : {}),
    dietPreferences: (profile.dietPreferences || [])
      .slice(0, 10)
      .map((s) => String(s).slice(0, 40)),
    allergies: (profile.allergies || [])
      .slice(0, 20)
      .map((s) => String(s).slice(0, 40)),
    dislikedFoods: (profile.dislikedFoods || [])
      .slice(0, 30)
      .map((s) => String(s).slice(0, 60)),
    bmr: Math.max(500, Math.min(6000, Math.round(profile.bmr))),
    tdee: Math.max(700, Math.min(10000, Math.round(profile.tdee))),
    targetCalories: Math.max(
      profile.gender === 'male' ? 1500 : 1200,
      Math.min(10000, Math.round(profile.targetCalories))
    ),
    targetProtein: Math.max(
      20,
      Math.min(600, Math.round(profile.targetProtein))
    ),
    targetCarbs: Math.max(0, Math.min(1500, Math.round(profile.targetCarbs))),
    targetFat: Math.max(10, Math.min(400, Math.round(profile.targetFat))),
    waterTargetMl: Math.max(
      500,
      Math.min(10000, Math.round(profile.waterTargetMl))
    ),
    onboardingCompleted: Boolean(profile.onboardingCompleted),
    streakCount: Math.max(0, Math.min(10000, Math.round(profile.streakCount))),
    lastLoggedDate: (profile.lastLoggedDate || '').slice(0, 10),
  };
}

export async function saveUserProfileToFirestore(
  user: User,
  profile: UserProfile
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const fields = sanitizeProfileFields(
    profile,
    user.email || profile.email,
    user.displayName || profile.displayName
  );

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      const { syncUserDirectoryToFirestore } = await import('./firestoreOps');
      await syncUserDirectoryToFirestore(user, {
        displayName: fields.displayName,
        onboardingCompleted: fields.onboardingCompleted,
      });
    } catch {
      // Non-blocking operational directory sync
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveDailyLogToFirestore(
  user: User,
  log: DailyLog
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/dailyLogs/${log.dateKey}`;
  const ref = doc(db, 'users', user.uid, 'dailyLogs', log.dateKey);

  const sanitizedMeals = log.meals.slice(0, 50).map((m) => ({
    id: String(m.id).slice(0, 80),
    foodId: String(m.foodId || 'custom').slice(0, 80),
    name: String(m.name).slice(0, 120),
    mealType: m.mealType,
    servings: Math.max(0.1, Math.min(20, Number(m.servings.toFixed(2)))),
    calories: Math.max(0, Math.round(m.calories)),
    protein: Math.max(0, Math.round(m.protein)),
    carbs: Math.max(0, Math.round(m.carbs)),
    fat: Math.max(0, Math.round(m.fat)),
    imageUrl: String(m.imageUrl || '').slice(0, 200),
    loggedAt: String(m.loggedAt || new Date().toISOString()).slice(0, 40),
    ...(m.isEstimate ? { isEstimate: true } : {}),
  }));

  const sanitizedWorkouts = (log.workouts || []).slice(0, 20).map((w) => ({
    id: String(w.id).slice(0, 80),
    exerciseId: String(w.exerciseId).slice(0, 60),
    name: String(w.name).slice(0, 100),
    intensity: w.intensity,
    durationMin: Math.max(5, Math.min(600, Math.round(w.durationMin))),
    caloriesBurned: Math.max(0, Math.min(5000, Math.round(w.caloriesBurned))),
    loggedAt: String(w.loggedAt || new Date().toISOString()).slice(0, 40),
  }));

  const basePayload: Record<string, unknown> = {
    uid: user.uid,
    dateKey: log.dateKey,
    waterMl: Math.max(0, Math.min(15000, Math.round(log.waterMl))),
    meals: sanitizedMeals,
    workouts: sanitizedWorkouts,
    updatedAt: serverTimestamp(),
  };

  if (
    typeof log.weightKg === 'number' &&
    log.weightKg >= 20 &&
    log.weightKg <= 350
  ) {
    basePayload.weightKg = Number(log.weightKg.toFixed(1));
  }

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, basePayload);
    } else {
      const updatePayload: Record<string, unknown> = {
        waterMl: basePayload.waterMl,
        meals: basePayload.meals,
        workouts: basePayload.workouts,
        updatedAt: serverTimestamp(),
      };
      if (basePayload.weightKg !== undefined) {
        updatePayload.weightKg = basePayload.weightKg;
      }
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMealPlanToFirestore(
  user: User,
  plan: DailyMealPlan
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/mealPlans/${plan.dateKey}`;
  const ref = doc(db, 'users', user.uid, 'mealPlans', plan.dateKey);

  const sanitizedSlots = plan.slots.slice(0, 8).map((s) => ({
    slotType: s.slotType,
    foodId: String(s.foodId).slice(0, 80),
    servings: Math.max(0.5, Math.min(2.0, Number(s.servings.toFixed(2)))),
    locked: Boolean(s.locked),
    consumed: Boolean(s.consumed),
  }));

  const sanitizedChecked = plan.shoppingChecked
    .slice(0, 150)
    .map((k) => String(k).slice(0, 120));

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        dateKey: plan.dateKey,
        slots: sanitizedSlots,
        shoppingChecked: sanitizedChecked,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        slots: sanitizedSlots,
        shoppingChecked: sanitizedChecked,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWeeklyPlanToFirestore(
  user: User,
  weeklyPlan: WeeklyMealPlan
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/weeklyPlans/${weeklyPlan.weekKey}`;
  const ref = doc(db, 'users', user.uid, 'weeklyPlans', weeklyPlan.weekKey);

  const sanitizedDays = weeklyPlan.days.slice(0, 7).map((day) => ({
    dateKey: String(day.dateKey).slice(0, 10),
    slots: day.slots.slice(0, 8).map((s) => ({
      slotType: s.slotType,
      foodId: String(s.foodId).slice(0, 80),
      servings: Math.max(0.5, Math.min(2.0, Number(s.servings.toFixed(2)))),
      locked: Boolean(s.locked),
      consumed: Boolean(s.consumed),
    })),
  }));

  const sanitizedChecked = weeklyPlan.shoppingChecked
    .slice(0, 250)
    .map((k) => String(k).slice(0, 120));

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        weekKey: weeklyPlan.weekKey,
        days: sanitizedDays,
        shoppingChecked: sanitizedChecked,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        days: sanitizedDays,
        shoppingChecked: sanitizedChecked,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Phase 3: Upload private body progress photo to Firebase Storage (with local cache backup)
export async function uploadBodyProgressPhoto(
  user: User | null,
  entryId: string,
  blob: Blob,
  dataUrl: string
): Promise<{ photoUrl?: string; photoPath?: string; usedLocalFallback: boolean }> {
  // Always keep fast local preview available
  saveLocalPhotoCache(entryId, dataUrl);

  if (!user || !user.emailVerified) {
    return { usedLocalFallback: true };
  }

  const path = `progress_photos/${user.uid}/${entryId}.jpg`;
  try {
    const objRef = storageRef(storage, path);
    await uploadBytes(objRef, blob, {
      contentType: 'image/jpeg',
      customMetadata: {
        visibility: 'private',
        ownerUid: user.uid,
      },
    });
    const downloadUrl = await getDownloadURL(objRef);
    return {
      photoUrl: downloadUrl.slice(0, 1000),
      photoPath: path.slice(0, 240),
      usedLocalFallback: false,
    };
  } catch (err) {
    console.warn(
      'Firebase Storage chưa sẵn sàng hoặc đang ngoại tuyến, ảnh được giữ riêng tư trên máy:',
      err
    );
    return { usedLocalFallback: true };
  }
}

export async function saveBodyProgressToFirestore(
  user: User,
  entry: BodyProgressEntry
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/bodyProgress/${entry.id}`;
  const ref = doc(db, 'users', user.uid, 'bodyProgress', entry.id);

  const optionalNums: Record<string, number> = {};
  const bounds: [keyof BodyProgressEntry, number, number][] = [
    ['weightKg', 20, 350],
    ['waistCm', 30, 250],
    ['chestCm', 40, 250],
    ['bellyCm', 30, 250],
    ['hipsCm', 40, 250],
    ['armCm', 10, 100],
    ['thighCm', 20, 150],
  ];
  for (const [k, min, max] of bounds) {
    const v = entry[k];
    if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) {
      optionalNums[k] = Number(v.toFixed(1));
    }
  }

  const safePhotoUrl =
    entry.photoUrl && entry.photoUrl.startsWith('http')
      ? entry.photoUrl.slice(0, 1000)
      : undefined;

  const basePayload: Record<string, unknown> = {
    uid: user.uid,
    id: entry.id,
    dateKey: entry.dateKey,
    ...optionalNums,
    ...(safePhotoUrl ? { photoUrl: safePhotoUrl } : {}),
    ...(entry.photoPath ? { photoPath: entry.photoPath.slice(0, 240) } : {}),
    ...(entry.note ? { note: entry.note.slice(0, 200) } : {}),
    isPrivate: true,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      const { uid: _u, id: _i, isPrivate: _p, ...updatable } = basePayload;
      await updateDoc(ref, updatable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBodyProgressFromFirestore(
  user: User,
  entry: BodyProgressEntry
): Promise<void> {
  removeLocalPhotoCache(entry.id);
  if (!user.emailVerified) return;

  if (entry.photoPath) {
    try {
      await deleteObject(storageRef(storage, entry.photoPath));
    } catch {
      // ignore if already deleted or local-only
    }
  }

  const path = `users/${user.uid}/bodyProgress/${entry.id}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'bodyProgress', entry.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReminderSettingsToFirestore(
  user: User,
  settings: ReminderSettings
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/settings/reminders`;
  const ref = doc(db, 'users', user.uid, 'settings', 'reminders');

  const sanitizedItems = settings.items.slice(0, 12).map((item) => ({
    id: String(item.id).slice(0, 40),
    type: item.type,
    label: String(item.label).slice(0, 80),
    time: /^\d{2}:\d{2}$/.test(item.time) ? item.time : '08:00',
    enabled: Boolean(item.enabled),
  }));

  const payload: Record<string, unknown> = {
    uid: user.uid,
    settingId: 'reminders',
    pushEnabled: Boolean(settings.pushEnabled),
    items: sanitizedItems,
    waterStartHour: Math.max(4, Math.min(14, Math.round(settings.waterStartHour))),
    waterEndHour: Math.max(14, Math.min(23, Math.round(settings.waterEndHour))),
    waterIntervalHours: Math.max(
      1,
      Math.min(8, Math.round(settings.waterIntervalHours))
    ),
    zaloOaEnabled: Boolean(settings.zaloOaEnabled),
    ...(settings.zaloPhone
      ? { zaloPhone: settings.zaloPhone.slice(0, 20) }
      : {}),
    ...(settings.zaloUserId
      ? { zaloUserId: settings.zaloUserId.slice(0, 80) }
      : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      const { uid: _u, settingId: _s, ...updatable } = payload;
      await updateDoc(ref, updatable);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function migrateGuestDataToFirestore(
  user: User,
  guestStore: LocalGuestStore
): Promise<boolean> {
  if (!user.emailVerified || !guestStore.profile) return false;

  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return false;
    }

    await saveUserProfileToFirestore(user, {
      ...guestStore.profile,
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || guestStore.profile.displayName,
    });

    for (const log of Object.values(guestStore.logsByDate)) {
      await saveDailyLogToFirestore(user, { ...log, uid: user.uid });
    }

    for (const plan of Object.values(guestStore.plansByDate)) {
      await saveMealPlanToFirestore(user, { ...plan, uid: user.uid });
    }

    for (const wp of Object.values(guestStore.weeklyPlansByWeek)) {
      await saveWeeklyPlanToFirestore(user, { ...wp, uid: user.uid });
    }

    for (const bp of guestStore.bodyProgress || []) {
      await saveBodyProgressToFirestore(user, { ...bp, uid: user.uid });
    }

    if (guestStore.reminderSettings) {
      await saveReminderSettingsToFirestore(user, {
        ...guestStore.reminderSettings,
        uid: user.uid,
      });
    }

    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function deleteAllUserDataAndAccount(user: User): Promise<void> {
  const uid = user.uid;
  try {
    if (user.emailVerified) {
      const logsSnap = await getDocs(
        query(collection(db, 'users', uid, 'dailyLogs'), where('uid', '==', uid))
      );
      const plansSnap = await getDocs(
        query(collection(db, 'users', uid, 'mealPlans'), where('uid', '==', uid))
      );
      const weeklySnap = await getDocs(
        query(
          collection(db, 'users', uid, 'weeklyPlans'),
          where('uid', '==', uid)
        )
      );
      const bodySnap = await getDocs(
        query(
          collection(db, 'users', uid, 'bodyProgress'),
          where('uid', '==', uid)
        )
      );
      const settingsSnap = await getDocs(
        query(collection(db, 'users', uid, 'settings'), where('uid', '==', uid))
      );

      for (const d of bodySnap.docs) {
        const bp = d.data() as BodyProgressEntry;
        if (bp.photoPath) {
          try {
            await deleteObject(storageRef(storage, bp.photoPath));
          } catch {
            // ignore missing object
          }
        }
      }

      try {
        const folderList = await listAll(
          storageRef(storage, `progress_photos/${uid}`)
        );
        await Promise.all(
          folderList.items.map((itemRef) =>
            deleteObject(itemRef).catch(() => undefined)
          )
        );
      } catch {
        // ignore if storage folder is empty or unavailable
      }

      const batch = writeBatch(db);
      logsSnap.forEach((d) => batch.delete(d.ref));
      plansSnap.forEach((d) => batch.delete(d.ref));
      weeklySnap.forEach((d) => batch.delete(d.ref));
      bodySnap.forEach((d) => batch.delete(d.ref));
      settingsSnap.forEach((d) => batch.delete(d.ref));
      await batch.commit();

      await deleteDoc(doc(db, 'users', uid));
      const { deleteUserDirectoryAndFeedbackOnSelfDelete } = await import(
        './firestoreOps'
      );
      await deleteUserDirectoryAndFeedbackOnSelfDelete(user);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }

  clearGuestStore();
  await deleteUser(user);
}

export interface AINutritionLookupResult {
  name: string;
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  note: string;
}

async function requestFreshGuestToken(): Promise<string> {
  const res = await fetch('/api/session/guest', { method: 'POST' });
  if (!res.ok) {
    throw new Error('Không thể khởi tạo phiên dùng thử với máy chủ.');
  }
  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    throw new Error('Phiên dùng thử không hợp lệ.');
  }
  try {
    localStorage.setItem(GUEST_AI_TOKEN_KEY, data.token);
  } catch {
    // ignore
  }
  return data.token;
}

async function getAIRequestHeaders(forceRefreshGuest: boolean = false): Promise<{
  headers: Record<string, string>;
  isGuest: boolean;
}> {
  if (auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    return {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      isGuest: false,
    };
  }

  let guestToken = '';
  if (!forceRefreshGuest) {
    try {
      guestToken = localStorage.getItem(GUEST_AI_TOKEN_KEY) || '';
    } catch {
      guestToken = '';
    }
  }
  if (!guestToken) {
    guestToken = await requestFreshGuestToken();
  }

  return {
    headers: {
      'Content-Type': 'application/json',
      'X-Guest-Session': guestToken,
    },
    isGuest: true,
  };
}

export async function fetchAIQuotaStatus(): Promise<AIQuotaStatus | null> {
  try {
    let { headers, isGuest } = await getAIRequestHeaders(false);
    let res = await fetch('/api/nutrition/quota', { headers });
    if (res.status === 401 && isGuest) {
      ({ headers } = await getAIRequestHeaders(true));
      res = await fetch('/api/nutrition/quota', { headers });
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { quota?: AIQuotaStatus };
    return data.quota ?? null;
  } catch {
    return null;
  }
}

export async function lookupNutritionWithAI(
  queryText: string,
  weightGrams?: number
): Promise<{ result: AINutritionLookupResult; quota?: AIQuotaStatus }> {
  let { headers, isGuest } = await getAIRequestHeaders(false);
  const body = JSON.stringify({
    query: queryText,
    ...(weightGrams && weightGrams > 0 ? { weightGrams } : {}),
  });

  let res = await fetch('/api/nutrition/lookup', {
    method: 'POST',
    headers,
    body,
  });

  if (res.status === 401 && isGuest) {
    ({ headers } = await getAIRequestHeaders(true));
    res = await fetch('/api/nutrition/lookup', {
      method: 'POST',
      headers,
      body,
    });
  }

  const data = (await res.json()) as {
    result?: AINutritionLookupResult;
    quota?: AIQuotaStatus;
    error?: string;
  };

  if (!res.ok || !data.result) {
    throw new Error(
      data.error || 'Không thể tra cứu món ăn bằng AI lúc này.'
    );
  }

  return { result: data.result, quota: data.quota };
}

export async function analyzeMealPhotoWithAI(
  imageBase64: string,
  mimeType: string,
  mealHint?: string
): Promise<{ result: AIPhotoAnalysisResult; quota?: AIQuotaStatus }> {
  let { headers, isGuest } = await getAIRequestHeaders(false);
  const body = JSON.stringify({
    imageBase64,
    mimeType,
    ...(mealHint ? { mealHint } : {}),
  });

  let res = await fetch('/api/nutrition/analyze-photo', {
    method: 'POST',
    headers,
    body,
  });

  if (res.status === 401 && isGuest) {
    ({ headers } = await getAIRequestHeaders(true));
    res = await fetch('/api/nutrition/analyze-photo', {
      method: 'POST',
      headers,
      body,
    });
  }

  const data = (await res.json()) as {
    result?: AIPhotoAnalysisResult;
    quota?: AIQuotaStatus;
    error?: string;
  };

  if (!res.ok || !data.result) {
    throw new Error(
      data.error || 'Không thể phân tích ảnh món ăn bằng AI lúc này.'
    );
  }

  return { result: data.result, quota: data.quota };
}

export async function lookupBarcodeProduct(
  barcode: string
): Promise<BarcodeProductResult> {
  const cleanCode = barcode.replace(/\D/g, '');
  const res = await fetch(
    `/api/nutrition/barcode/${encodeURIComponent(cleanCode)}`
  );
  const data = (await res.json()) as BarcodeProductResult;
  if (!res.ok || !data.found) {
    return {
      found: false,
      barcode: cleanCode,
      productName: '',
      brand: '',
      servingLabel: '100g',
      servingGrams: 100,
      caloriesPer100g: 0,
      proteinPer100g: 0,
      carbsPer100g: 0,
      fatPer100g: 0,
      message:
        data.message ||
        'Không tìm thấy sản phẩm trong Open Food Facts. Bạn hãy nhập số liệu từ nhãn sản phẩm.',
    };
  }
  return data;
}

export function exportAllDataAsJSON(
  profile: UserProfile | null,
  logsByDate: Record<string, DailyLog>,
  plansByDate: Record<string, DailyMealPlan>,
  weeklyPlansByWeek: Record<string, WeeklyMealPlan> = {},
  bodyProgress: BodyProgressEntry[] = [],
  reminderSettings?: ReminderSettings
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'Bếp Macro',
    profile,
    dailyLogs: logsByDate,
    mealPlans: plansByDate,
    weeklyPlans: weeklyPlansByWeek,
    bodyProgress,
    reminderSettings,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(
    blob,
    `bep-macro-du-lieu-${new Date().toISOString().slice(0, 10)}.json`
  );
}

export function exportLogsAsCSV(logsByDate: Record<string, DailyLog>): void {
  const headers = [
    'Ngày',
    'Nước uống (ml)',
    'Cân nặng (kg)',
    'Calo tập luyện (kcal)',
    'Bữa ăn',
    'Tên món',
    'Khẩu phần',
    'Calo (kcal)',
    'Đạm (g)',
    'Tinh bột (g)',
    'Chất béo (g)',
  ];
  const rows: string[][] = [headers];

  const sortedDates = Object.keys(logsByDate).sort();
  for (const dateKey of sortedDates) {
    const log = logsByDate[dateKey];
    const burned = (log.workouts || []).reduce(
      (s, w) => s + w.caloriesBurned,
      0
    );
    if (!log.meals.length) {
      rows.push([
        dateKey,
        String(log.waterMl),
        log.weightKg ? String(log.weightKg) : '',
        String(burned),
        '',
        '(Chưa ghi món)',
        '0',
        '0',
        '0',
        '0',
        '0',
      ]);
      continue;
    }
    for (const meal of log.meals) {
      rows.push([
        dateKey,
        String(log.waterMl),
        log.weightKg ? String(log.weightKg) : '',
        String(burned),
        meal.mealType,
        meal.name,
        String(meal.servings),
        String(meal.calories),
        String(meal.protein),
        String(meal.carbs),
        String(meal.fat),
      ]);
    }
  }

  const csvContent =
    '\uFEFF' + rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(
    blob,
    `bep-macro-nhat-ky-${new Date().toISOString().slice(0, 10)}.csv`
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type FeedbackCategory = 'bug' | 'feature' | 'food_data' | 'other';

export async function submitUserFeedback(payload: {
  category: FeedbackCategory;
  title: string;
  message: string;
  contactEmail?: string;
  diagnostics?: {
    route?: string;
    viewport?: string;
    userAgent?: string;
    appMode?: string;
  };
}): Promise<{ id: string; message: string }> {
  if (auth.currentUser && auth.currentUser.emailVerified) {
    const { submitFeedbackToFirestore } = await import('./firestoreOps');
    return submitFeedbackToFirestore(auth.currentUser, payload);
  }

  let { headers, isGuest } = await getAIRequestHeaders(false);
  const body = JSON.stringify(payload);

  let res = await fetch('/api/feedback', {
    method: 'POST',
    headers,
    body,
  });

  if (res.status === 401 && isGuest) {
    ({ headers } = await getAIRequestHeaders(true));
    res = await fetch('/api/feedback', {
      method: 'POST',
      headers,
      body,
    });
  }

  const data = (await res.json()) as {
    ok?: boolean;
    id?: string;
    message?: string;
    error?: string;
  };

  if (!res.ok || !data.id) {
    throw new Error(
      data.error || 'Không thể gửi góp ý lúc này. Vui lòng thử lại sau.'
    );
  }

  return {
    id: data.id,
    message: data.message || 'Cảm ơn bạn! Góp ý của bạn đã được ghi nhận.',
  };
}

export async function triggerWelcomeEmailIfNeeded(
  user: User,
  displayName?: string
): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  const sentKey = `bepmacro_welcome_sent_${user.uid}`;
  try {
    if (localStorage.getItem(sentKey)) return;
  } catch {
    // ignore storage errors
  }

  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/emails/welcome', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        displayName: displayName || user.displayName || 'Bạn tập',
      }),
    });
    if (res.ok) {
      try {
        localStorage.setItem(sentKey, new Date().toISOString());
      } catch {
        // ignore
      }
    }
  } catch {
    // Non-blocking welcome email
  }
}

export async function sendTelemetryActivity(
  type: 'session_ping' | 'meal_logged' | 'onboarding_completed' | 'deletion_requested',
  onboardingCompleted?: boolean
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (auth.currentUser && auth.currentUser.emailVerified) {
    try {
      const { syncUserDirectoryToFirestore } = await import('./firestoreOps');
      await syncUserDirectoryToFirestore(auth.currentUser, {
        ...(onboardingCompleted !== undefined ? { onboardingCompleted } : {}),
        ...(type === 'deletion_requested'
          ? { deletionRequestedAt: new Date().toISOString() }
          : {}),
      });
    } catch {
      // Non-blocking directory sync
    }
  }
  try {
    const { headers } = await getAIRequestHeaders(false);
    await fetch('/api/telemetry/activity', {
      method: 'POST',
      headers,
      body: JSON.stringify({ type, onboardingCompleted }),
    });
  } catch {
    // Non-blocking aggregate telemetry
  }
}

// parseAndValidateBackupJSON is re-exported from ../utils/backup above

