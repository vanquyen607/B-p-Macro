import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  Activity,
  BarChart3,
  BookOpen,
  Moon,
  PlusCircle,
  ShieldCheck,
  Sun,
  User as UserIcon,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { getCatalogFoods, syncPublicFoodCatalog } from './services/foodCatalog';
import { syncPublicConfig } from './services/publicConfig';
import { fetchAdminMe } from './services/adminApi';
import {
  ActiveTab,
  AllergenType,
  BodyProgressEntry,
  DailyLog,
  DailyMealPlan,
  DietPreference,
  LoggedMeal,
  LoggedWorkout,
  MealPlanSlot,
  MealType,
  ReminderSettings,
  UserProfile,
  VietnameseFood,
  WeeklyMealPlan,
  WorkoutExercise,
  WorkoutIntensity,
} from './types/nutrition';
import {
  computeStreak,
  generateDailyMealPlan,
  generateWeeklyMealPlan,
  getDateKey,
  getFoodConflictReasons,
  getWeekStartKey,
  pickFoodForSlot,
  rescaleSlotToTarget,
  scaleFoodMacros,
} from './utils/nutrition';
import {
  clearGuestStore,
  clearPendingTermsAcceptedAt,
  deleteAllUserDataAndAccount,
  deleteBodyProgressFromFirestore,
  getDefaultReminderSettings,
  getPendingTermsAcceptedAt,
  loadGuestStore,
  LocalGuestStore,
  migrateGuestDataToFirestore,
  removeLocalPhotoCache,
  saveBodyProgressToFirestore,
  saveDailyLogToFirestore,
  saveGuestStore,
  saveMealPlanToFirestore,
  saveReminderSettingsToFirestore,
  saveUserProfileToFirestore,
  saveWeeklyPlanToFirestore,
  sendTelemetryActivity,
  triggerWelcomeEmailIfNeeded,
  uploadBodyProgressPhoto,
} from './services/dataSync';
import { trackPageView } from './lib/analytics';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useReminders } from './hooks/useReminders';
import type { AddFoodMode } from './components/AddFoodView';
import { AuthModal } from './components/AuthModal';
import { ConsentBanner } from './components/ConsentBanner';
import { DishDetailModal } from './components/DishDetailModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { LandingPage } from './components/landing/LandingPage';
import { AnnouncementBanner } from './components/AnnouncementBanner';
import type { CalculatorDraft } from './components/landing/LandingCalculator';

const OnboardingFlow = lazy(() =>
  import('./components/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow }))
);
const DashboardToday = lazy(() =>
  import('./components/DashboardToday').then((m) => ({ default: m.DashboardToday }))
);
const MenuAndShopping = lazy(() =>
  import('./components/MenuAndShopping').then((m) => ({ default: m.MenuAndShopping }))
);
const AddFoodView = lazy(() =>
  import('./components/AddFoodView').then((m) => ({ default: m.AddFoodView }))
);
const ProgressView = lazy(() =>
  import('./components/ProgressView').then((m) => ({ default: m.ProgressView }))
);
const ProfileAccountView = lazy(() =>
  import('./components/ProfileAccountView').then((m) => ({
    default: m.ProfileAccountView,
  }))
);
const LegalPageView = lazy(() =>
  import('./components/legal/LegalDocumentsView').then((m) => ({
    default: m.LegalPageView,
  }))
);
const NutritionSourcesPageView = lazy(() =>
  import('./components/legal/NutritionSourcesView').then((m) => ({
    default: m.NutritionSourcesPageView,
  }))
);
const AdminPortal = lazy(() =>
  import('./components/admin/AdminPortal').then((m) => ({
    default: m.AdminPortal,
  }))
);
const NotFound404View = lazy(() =>
  import('./components/admin/NotFound404View').then((m) => ({
    default: m.NotFound404View,
  }))
);

type AppRoute =
  | '/'
  | '/onboarding'
  | '/app'
  | '/login'
  | '/privacy'
  | '/terms'
  | '/sources'
  | '/admin';

function normalizeRoute(pathname: string): AppRoute {
  if (pathname === '/onboarding') return '/onboarding';
  if (pathname === '/app') return '/app';
  if (pathname === '/login') return '/login';
  if (pathname === '/privacy') return '/privacy';
  if (pathname === '/terms') return '/terms';
  if (pathname === '/sources') return '/sources';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return '/admin';
  return '/';
}

export default function App() {
  const isOnline = useOnlineStatus();
  const todayKey = getDateKey();
  const currentWeekKey = getWeekStartKey();

  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );
  const [calculatorDraft, setCalculatorDraft] = useState<CalculatorDraft | null>(
    null
  );

  const navigateTo = useCallback(
    (nextRoute: AppRoute, options?: { replace?: boolean }) => {
      setRoute(nextRoute);
      if (window.location.pathname !== nextRoute) {
        if (options?.replace) {
          window.history.replaceState({}, '', nextRoute);
        } else {
          window.history.pushState({}, '', nextRoute);
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    []
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bepmacro_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('bepmacro_dark_mode', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [adminClaimChecked, setAdminClaimChecked] = useState(false);
  const [hasAdminClaim, setHasAdminClaim] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(
    () => loadGuestStore().profile
  );
  const [logsByDate, setLogsByDate] = useState<Record<string, DailyLog>>(
    () => loadGuestStore().logsByDate
  );
  const [plansByDate, setPlansByDate] = useState<Record<string, DailyMealPlan>>(
    () => loadGuestStore().plansByDate
  );
  const [weeklyPlansByWeek, setWeeklyPlansByWeek] = useState<
    Record<string, WeeklyMealPlan>
  >(() => loadGuestStore().weeklyPlansByWeek);
  const [bodyProgress, setBodyProgress] = useState<BodyProgressEntry[]>(
    () => loadGuestStore().bodyProgress
  );
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(
    () => loadGuestStore().reminderSettings
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [addMode, setAddMode] = useState<AddFoodMode>('library');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'reset'>('login');
  const [detailDish, setDetailDish] = useState<{
    food: VietnameseFood;
    servings: number;
    mealType?: MealType;
  } | null>(null);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const {
    permission: pushPermission,
    requestPushPermission,
    sendTestNotification,
  } = useReminders(reminderSettings, profile?.displayName || '', showToast);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudLoaded(false);
        const guest = loadGuestStore();
        setProfile(guest.profile);
        setLogsByDate(guest.logsByDate);
        setPlansByDate(guest.plansByDate);
        setWeeklyPlansByWeek(guest.weeklyPlansByWeek);
        setBodyProgress(guest.bodyProgress);
        setReminderSettings(guest.reminderSettings);
      }
    });
    return () => unsub();
  }, []);

  const isCloudSyncedUser = Boolean(firebaseUser && firebaseUser.emailVerified);

  // Sync live food catalog & public runtime config from server
  useEffect(() => {
    void syncPublicFoodCatalog();
    void syncPublicConfig();
  }, []);

  // Verify Admin/Editor access strictly via Firebase ID token (Custom Claims or server-verified role)
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setHasAdminClaim(false);
      setAdminClaimChecked(true);
      return;
    }
    let cancelled = false;
    setAdminClaimChecked(false);
    firebaseUser
      .getIdTokenResult()
      .then(async (res) => {
        if (cancelled) return;
        const claims = res.claims || {};
        if (claims.admin === true || claims.editor === true) {
          setHasAdminClaim(true);
          setAdminClaimChecked(true);
          return;
        }
        try {
          await fetchAdminMe(firebaseUser);
          if (!cancelled) {
            setHasAdminClaim(true);
            setAdminClaimChecked(true);
          }
        } catch {
          if (!cancelled) {
            setHasAdminClaim(false);
            setAdminClaimChecked(true);
          }
        }
      })
      .catch(() => {
        if (cancelled) return;
        setHasAdminClaim(false);
        setAdminClaimChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Privacy-free aggregate session ping for Admin Overview DAU/WAU
  useEffect(() => {
    if (!authReady || route === '/admin') return;
    if (firebaseUser && firebaseUser.emailVerified && !cloudLoaded) return;
    void sendTelemetryActivity(
      'session_ping',
      Boolean(profile?.onboardingCompleted)
    );
  }, [
    authReady,
    firebaseUser,
    cloudLoaded,
    profile?.onboardingCompleted,
    route,
  ]);

  // Automatic route governance:
  // - Admin / Editor logging in from "/" or "/login" -> straight to "/admin"
  // - Logged in user with completed profile -> /app ("Hôm nay")
  // - Logged in user without completed profile -> /onboarding
  // - /login -> open AuthModal when unauthenticated
  // - /app without completed profile -> /onboarding
  useEffect(() => {
    if (!authReady) return;
    if (
      route === '/privacy' ||
      route === '/terms' ||
      route === '/sources' ||
      route === '/admin'
    ) {
      return;
    }
    if (firebaseUser) {
      if (isCloudSyncedUser && (!cloudLoaded || !adminClaimChecked)) return;
      if (hasAdminClaim && (route === '/' || route === '/login')) {
        setAuthModalOpen(false);
        navigateTo('/admin', { replace: true });
        return;
      }
      if (profile?.onboardingCompleted) {
        if (route === '/' || route === '/login') {
          setAuthModalOpen(false);
          navigateTo('/app', { replace: true });
        }
      } else {
        if (route === '/' || route === '/app' || route === '/login') {
          setAuthModalOpen(false);
          navigateTo('/onboarding', { replace: true });
        }
      }
      return;
    }

    if (route === '/login') {
      setAuthModalMode('login');
      setAuthModalOpen(true);
    } else if (route === '/app' && !profile?.onboardingCompleted) {
      navigateTo('/onboarding', { replace: true });
    }
  }, [
    authReady,
    firebaseUser,
    isCloudSyncedUser,
    cloudLoaded,
    adminClaimChecked,
    hasAdminClaim,
    profile?.onboardingCompleted,
    route,
    navigateTo,
  ]);

  // Privacy-first GA4 page-view tracking (only fires when user explicitly consented)
  useEffect(() => {
    trackPageView(route === '/app' ? `/app/${activeTab}` : route);
  }, [route, activeTab]);

  // Idempotent welcome email once verified user has completed onboarding
  useEffect(() => {
    if (firebaseUser?.emailVerified && profile?.onboardingCompleted) {
      void triggerWelcomeEmailIfNeeded(firebaseUser, profile.displayName);
    }
  }, [firebaseUser, profile?.onboardingCompleted, profile?.displayName]);

  // Sync guest data up & attach Firestore real-time listeners when verified
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      return;
    }

    let cancelled = false;
    const uid = firebaseUser.uid;

    const runMigrationAndListen = async () => {
      const guest = loadGuestStore();
      const pendingTerms = getPendingTermsAcceptedAt();
      if (guest.profile) {
        try {
          const guestToMigrate = pendingTerms && !guest.profile.termsAcceptedAt
            ? {
                ...guest,
                profile: { ...guest.profile, termsAcceptedAt: pendingTerms },
              }
            : guest;
          const migrated = await migrateGuestDataToFirestore(
            firebaseUser,
            guestToMigrate
          );
          if (migrated && !cancelled) {
            clearGuestStore();
            clearPendingTermsAcceptedAt();
            showToast('Đã đồng bộ dữ liệu dùng thử lên tài khoản của bạn!');
          }
        } catch (err) {
          console.error('Lỗi đồng bộ dữ liệu dùng thử:', err);
        }
      }
    };

    void runMigrationAndListen();

    const userDocPath = `users/${uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          setProfile((prev) => prev);
        }
        setCloudLoaded(true);
      },
      (error) => handleFirestoreError(error, OperationType.GET, userDocPath)
    );

    const logsPath = `users/${uid}/dailyLogs`;
    const unsubLogs = onSnapshot(
      query(collection(db, 'users', uid, 'dailyLogs'), where('uid', '==', uid)),
      (snap) => {
        if (cancelled) return;
        const next: Record<string, DailyLog> = {};
        snap.forEach((d) => {
          const data = d.data() as DailyLog;
          next[data.dateKey] = data;
        });
        setLogsByDate(next);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, logsPath)
    );

    const plansPath = `users/${uid}/mealPlans`;
    const unsubPlans = onSnapshot(
      query(collection(db, 'users', uid, 'mealPlans'), where('uid', '==', uid)),
      (snap) => {
        if (cancelled) return;
        const next: Record<string, DailyMealPlan> = {};
        snap.forEach((d) => {
          const data = d.data() as DailyMealPlan;
          next[data.dateKey] = data;
        });
        setPlansByDate(next);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, plansPath)
    );

    const weeklyPlansPath = `users/${uid}/weeklyPlans`;
    const unsubWeeklyPlans = onSnapshot(
      query(
        collection(db, 'users', uid, 'weeklyPlans'),
        where('uid', '==', uid)
      ),
      (snap) => {
        if (cancelled) return;
        const next: Record<string, WeeklyMealPlan> = {};
        snap.forEach((d) => {
          const data = d.data() as WeeklyMealPlan;
          next[data.weekKey] = data;
        });
        setWeeklyPlansByWeek(next);
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, weeklyPlansPath)
    );

    const bodyPath = `users/${uid}/bodyProgress`;
    const unsubBody = onSnapshot(
      query(collection(db, 'users', uid, 'bodyProgress'), where('uid', '==', uid)),
      (snap) => {
        if (cancelled) return;
        const next: BodyProgressEntry[] = [];
        snap.forEach((d) => {
          next.push(d.data() as BodyProgressEntry);
        });
        next.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        setBodyProgress(next);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, bodyPath)
    );

    const remindersPath = `users/${uid}/settings/reminders`;
    const unsubReminders = onSnapshot(
      doc(db, 'users', uid, 'settings', 'reminders'),
      (snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setReminderSettings({
            ...getDefaultReminderSettings(uid),
            ...(snap.data() as Partial<ReminderSettings>),
          });
        } else {
          setReminderSettings(getDefaultReminderSettings(uid));
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, remindersPath)
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubLogs();
      unsubPlans();
      unsubWeeklyPlans();
      unsubBody();
      unsubReminders();
    };
  }, [authReady, firebaseUser, showToast]);

  // Persist locally when in Guest mode or unverified Email mode
  useEffect(() => {
    if (!isCloudSyncedUser) {
      saveGuestStore({
        profile,
        logsByDate,
        plansByDate,
        weeklyPlansByWeek,
        bodyProgress,
        reminderSettings,
      });
    }
  }, [
    isCloudSyncedUser,
    profile,
    logsByDate,
    plansByDate,
    weeklyPlansByWeek,
    bodyProgress,
    reminderSettings,
  ]);

  const currentUid = firebaseUser?.uid || 'guest';

  const todayLog: DailyLog = useMemo(() => {
    return (
      logsByDate[todayKey] || {
        uid: currentUid,
        dateKey: todayKey,
        waterMl: 0,
        meals: [],
        workouts: [],
      }
    );
  }, [logsByDate, todayKey, currentUid]);

  const todayPlan: DailyMealPlan = useMemo(() => {
    if (plansByDate[todayKey]) return plansByDate[todayKey];
    const targetCal = profile?.targetCalories || 2000;
    return {
      uid: currentUid,
      dateKey: todayKey,
      slots: generateDailyMealPlan(targetCal, undefined, profile),
      shoppingChecked: [],
    };
  }, [plansByDate, todayKey, currentUid, profile]);

  const currentWeeklyPlan: WeeklyMealPlan = useMemo(() => {
    if (weeklyPlansByWeek[currentWeekKey]) {
      return weeklyPlansByWeek[currentWeekKey];
    }
    const targetCal = profile?.targetCalories || 2000;
    return {
      uid: currentUid,
      weekKey: currentWeekKey,
      days: generateWeeklyMealPlan(
        currentWeekKey,
        targetCal,
        undefined,
        profile
      ),
      shoppingChecked: [],
    };
  }, [weeklyPlansByWeek, currentWeekKey, currentUid, profile]);

  const streakCount = useMemo(
    () => computeStreak(logsByDate, todayKey),
    [logsByDate, todayKey]
  );

  // Persist helpers (state + Firestore)
  const persistProfile = useCallback(
    async (nextProfile: UserProfile) => {
      setProfile(nextProfile);
      if (firebaseUser && firebaseUser.emailVerified) {
        await saveUserProfileToFirestore(firebaseUser, nextProfile);
      }
    },
    [firebaseUser]
  );

  const persistDailyLog = useCallback(
    async (nextLog: DailyLog) => {
      setLogsByDate((prev) => ({ ...prev, [nextLog.dateKey]: nextLog }));
      if (firebaseUser && firebaseUser.emailVerified) {
        await saveDailyLogToFirestore(firebaseUser, nextLog);
      }
    },
    [firebaseUser]
  );

  const persistMealPlan = useCallback(
    async (nextPlan: DailyMealPlan) => {
      setPlansByDate((prev) => ({ ...prev, [nextPlan.dateKey]: nextPlan }));
      if (firebaseUser && firebaseUser.emailVerified) {
        await saveMealPlanToFirestore(firebaseUser, nextPlan);
      }
    },
    [firebaseUser]
  );

  const persistWeeklyPlan = useCallback(
    async (nextWeekly: WeeklyMealPlan) => {
      setWeeklyPlansByWeek((prev) => ({
        ...prev,
        [nextWeekly.weekKey]: nextWeekly,
      }));
      if (firebaseUser && firebaseUser.emailVerified) {
        await saveWeeklyPlanToFirestore(firebaseUser, nextWeekly);
      }
    },
    [firebaseUser]
  );

  // Replace any conflicting slots when diet/allergy preferences change
  const sanitizePlanForProfile = useCallback(
    (slots: MealPlanSlot[], targetProfile: UserProfile): MealPlanSlot[] => {
      const foods = getCatalogFoods();
      return slots.map((slot) => {
        if (slot.locked) return slot;
        const food = foods.find((f) => f.id === slot.foodId);
        if (!food || getFoodConflictReasons(food, targetProfile).length > 0) {
          const replacement = pickFoodForSlot(
            slot.slotType,
            slot.foodId,
            targetProfile
          );
          return rescaleSlotToTarget(
            { ...slot, foodId: replacement.id, consumed: false },
            targetProfile.targetCalories
          );
        }
        return rescaleSlotToTarget(slot, targetProfile.targetCalories);
      });
    },
    []
  );

  // Onboarding / Profile Save
  const handleCompleteProfile = async (
    data: Omit<
      UserProfile,
      'uid' | 'email' | 'displayName' | 'createdAt' | 'updatedAt'
    > & { displayName: string }
  ) => {
    const pendingTerms = getPendingTermsAcceptedAt();
    const nextProfile: UserProfile = {
      ...data,
      uid: firebaseUser?.uid || 'guest',
      email: firebaseUser?.email || '',
      displayName: data.displayName,
      termsAcceptedAt:
        data.termsAcceptedAt || profile?.termsAcceptedAt || pendingTerms,
      bodyPhotoConsentAt:
        data.bodyPhotoConsentAt || profile?.bodyPhotoConsentAt,
      streakCount,
      lastLoggedDate: profile?.lastLoggedDate || '',
    };
    await persistProfile(nextProfile);
    if (pendingTerms && firebaseUser?.emailVerified) {
      clearPendingTermsAcceptedAt();
    }

    const nextSlots = plansByDate[todayKey]
      ? sanitizePlanForProfile(plansByDate[todayKey].slots, nextProfile)
      : generateDailyMealPlan(
          nextProfile.targetCalories,
          undefined,
          nextProfile
        );

    await persistMealPlan({
      uid: nextProfile.uid,
      dateKey: todayKey,
      slots: nextSlots,
      shoppingChecked: plansByDate[todayKey]?.shoppingChecked || [],
    });

    if (weeklyPlansByWeek[currentWeekKey]) {
      await persistWeeklyPlan({
        ...weeklyPlansByWeek[currentWeekKey],
        uid: nextProfile.uid,
        days: weeklyPlansByWeek[currentWeekKey].days.map((d) => ({
          ...d,
          slots: sanitizePlanForProfile(d.slots, nextProfile),
        })),
      });
    }

    setCalculatorDraft(null);
    setIsEditingProfile(false);
    void sendTelemetryActivity('onboarding_completed', true);
    navigateTo('/app');
    showToast('Đã cập nhật mục tiêu dinh dưỡng!');
  };

  // Live diet & allergy update from Menu or Profile
  const handleUpdateDietSettings = async (next: {
    dietPreferences: DietPreference[];
    allergies: AllergenType[];
    dislikedFoods: string[];
  }) => {
    if (!profile) return;
    const nextProfile: UserProfile = {
      ...profile,
      dietPreferences: next.dietPreferences,
      allergies: next.allergies,
      dislikedFoods: next.dislikedFoods,
    };
    await persistProfile(nextProfile);

    // Filter out newly conflicting items from active daily & weekly plans (preserving locked slots)
    const nextDailySlots = sanitizePlanForProfile(todayPlan.slots, nextProfile);
    await persistMealPlan({
      ...todayPlan,
      uid: currentUid,
      slots: nextDailySlots,
    });

    const nextWeeklyDays = currentWeeklyPlan.days.map((d) => ({
      ...d,
      slots: sanitizePlanForProfile(d.slots, nextProfile),
    }));
    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      days: nextWeeklyDays,
    });

    showToast('Đã cập nhật chế độ ăn & lọc lại thực đơn!');
  };

  // Water & Weight Handlers
  const handleAddWater = async (deltaMl: number) => {
    const nextWater = Math.max(0, Math.min(15000, todayLog.waterMl + deltaMl));
    await persistDailyLog({
      ...todayLog,
      uid: currentUid,
      waterMl: nextWater,
    });
  };

  const handleSaveWeight = async (
    weightKg: number,
    targetDateKey: string = todayKey
  ) => {
    const targetLog = logsByDate[targetDateKey] || {
      uid: currentUid,
      dateKey: targetDateKey,
      waterMl: 0,
      meals: [],
      workouts: [],
    };
    await persistDailyLog({
      ...targetLog,
      uid: currentUid,
      weightKg,
    });
    if (profile && targetDateKey === todayKey) {
      await persistProfile({ ...profile, weightKg });
    }
    showToast(`Đã ghi nhận cân nặng ${weightKg} kg`);
  };

  // Streak update helper
  const syncStreakAfterLog = async (nextTodayLog: DailyLog) => {
    if (!profile) return;
    const nextLogs = {
      ...logsByDate,
      [todayKey]: nextTodayLog,
    };
    const nextStreak = computeStreak(nextLogs, todayKey);
    if (
      nextStreak !== profile.streakCount ||
      profile.lastLoggedDate !== todayKey
    ) {
      await persistProfile({
        ...profile,
        streakCount: nextStreak,
        lastLoggedDate: todayKey,
      });
    }
  };

  // Meal Logging Handlers
  const appendLoggedMeal = async (meal: LoggedMeal) => {
    const nextMeals = [meal, ...todayLog.meals].slice(0, 50);
    const nextLog: DailyLog = {
      ...todayLog,
      uid: currentUid,
      meals: nextMeals,
    };
    await persistDailyLog(nextLog);
    await syncStreakAfterLog(nextLog);
    void sendTelemetryActivity('meal_logged', Boolean(profile?.onboardingCompleted));
  };

  const handleLogVietnameseFood = async (
    food: VietnameseFood,
    servings: number,
    mealType: MealType
  ) => {
    const scaled = scaleFoodMacros(food, servings);
    const entry: LoggedMeal = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      foodId: food.id,
      name: food.name,
      mealType,
      servings,
      calories: scaled.calories,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fat: scaled.fat,
      imageUrl: food.imageUrl,
      loggedAt: new Date().toISOString(),
    };
    await appendLoggedMeal(entry);
    showToast(`Đã ghi ${food.name} (+${scaled.calories} kcal)`);
  };

  const handleLogCustomFood = async (entry: {
    name: string;
    mealType: MealType;
    servings: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    isEstimate?: boolean;
  }) => {
    await appendLoggedMeal({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      foodId: 'custom',
      name: entry.name,
      mealType: entry.mealType,
      servings: entry.servings,
      calories: entry.calories,
      protein: entry.protein,
      carbs: entry.carbs,
      fat: entry.fat,
      imageUrl: '',
      loggedAt: new Date().toISOString(),
      isEstimate: entry.isEstimate,
    });
    showToast(`Đã ghi ${entry.name} (+${entry.calories} kcal)`);
  };

  const handleRemoveMeal = async (mealId: string) => {
    const nextMeals = todayLog.meals.filter((m) => m.id !== mealId);
    await persistDailyLog({
      ...todayLog,
      uid: currentUid,
      meals: nextMeals,
    });
  };

  const handleUpdateMealServings = async (
    mealId: string,
    nextServings: number
  ) => {
    if (!Number.isFinite(nextServings)) return;
    const clamped = Math.round(
      Math.max(0.1, Math.min(20, nextServings)) * 100
    ) / 100;
    const nextMeals = todayLog.meals.map((m) => {
      if (m.id !== mealId || !(m.servings > 0) || m.servings === clamped) {
        return m;
      }
      const ratio = clamped / m.servings;
      return {
        ...m,
        servings: clamped,
        calories: Math.round(m.calories * ratio),
        protein: Math.round(m.protein * ratio),
        carbs: Math.round(m.carbs * ratio),
        fat: Math.round(m.fat * ratio),
      };
    });
    await persistDailyLog({
      ...todayLog,
      uid: currentUid,
      meals: nextMeals,
    });
  };

  // Workout Logging Handlers (MET-based)
  const handleLogWorkout = async (workout: {
    exercise: WorkoutExercise;
    intensity: WorkoutIntensity;
    durationMin: number;
    caloriesBurned: number;
  }) => {
    const entry: LoggedWorkout = {
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      exerciseId: workout.exercise.id,
      name: workout.exercise.name,
      intensity: workout.intensity,
      durationMin: workout.durationMin,
      caloriesBurned: workout.caloriesBurned,
      loggedAt: new Date().toISOString(),
    };
    const nextWorkouts = [entry, ...(todayLog.workouts || [])].slice(0, 20);
    const nextLog: DailyLog = {
      ...todayLog,
      uid: currentUid,
      workouts: nextWorkouts,
    };
    await persistDailyLog(nextLog);
    await syncStreakAfterLog(nextLog);
    showToast(
      `Đã ghi buổi tập ${workout.exercise.name} (-${workout.caloriesBurned} kcal)`
    );
  };

  const handleRemoveWorkout = async (workoutId: string) => {
    const nextWorkouts = (todayLog.workouts || []).filter(
      (w) => w.id !== workoutId
    );
    await persistDailyLog({
      ...todayLog,
      uid: currentUid,
      workouts: nextWorkouts,
    });
  };

  // Daily Meal Plan Handlers
  const handleRegeneratePlan = async () => {
    const targetCal = profile?.targetCalories || 2000;
    const nextSlots = generateDailyMealPlan(
      targetCal,
      todayPlan.slots,
      profile
    );
    await persistMealPlan({
      ...todayPlan,
      uid: currentUid,
      slots: nextSlots,
    });
    showToast('Đã tạo thực đơn mới phù hợp mục tiêu & chế độ ăn!');
  };

  const handleSwapSlotFood = async (slotType: MealType) => {
    const currentSlot = todayPlan.slots.find((s) => s.slotType === slotType);
    const newFood = pickFoodForSlot(slotType, currentSlot?.foodId, profile);
    const targetCal = profile?.targetCalories || 2000;
    const nextSlots = todayPlan.slots.map((s) =>
      s.slotType === slotType
        ? rescaleSlotToTarget(
            {
              ...s,
              foodId: newFood.id,
              consumed: false,
            },
            targetCal
          )
        : s
    );
    await persistMealPlan({ ...todayPlan, uid: currentUid, slots: nextSlots });
  };

  const handleChangeSlotServings = async (
    slotType: MealType,
    servings: number
  ) => {
    const nextSlots = todayPlan.slots.map((s) =>
      s.slotType === slotType ? { ...s, servings } : s
    );
    await persistMealPlan({ ...todayPlan, uid: currentUid, slots: nextSlots });
  };

  const handleToggleLockSlot = async (slotType: MealType) => {
    const nextSlots = todayPlan.slots.map((s) =>
      s.slotType === slotType ? { ...s, locked: !s.locked } : s
    );
    await persistMealPlan({ ...todayPlan, uid: currentUid, slots: nextSlots });
  };

  const handleConsumeSlot = async (slot: MealPlanSlot, food: VietnameseFood) => {
    await handleLogVietnameseFood(food, slot.servings, slot.slotType);
    const nextSlots = todayPlan.slots.map((s) =>
      s.slotType === slot.slotType ? { ...s, consumed: true } : s
    );
    await persistMealPlan({ ...todayPlan, uid: currentUid, slots: nextSlots });
  };

  const handleToggleShoppingItem = async (key: string) => {
    const exists = todayPlan.shoppingChecked.includes(key);
    const nextChecked = exists
      ? todayPlan.shoppingChecked.filter((k) => k !== key)
      : [...todayPlan.shoppingChecked, key];
    await persistMealPlan({
      ...todayPlan,
      uid: currentUid,
      shoppingChecked: nextChecked,
    });
  };

  const handleClearShoppingChecked = async () => {
    await persistMealPlan({
      ...todayPlan,
      uid: currentUid,
      shoppingChecked: [],
    });
  };

  // Weekly 7-Day Meal Plan Handlers
  const handleRegenerateWeeklyPlan = async () => {
    const targetCal = profile?.targetCalories || 2000;
    const nextDays = generateWeeklyMealPlan(
      currentWeekKey,
      targetCal,
      currentWeeklyPlan.days,
      profile
    );
    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      days: nextDays,
    });
    showToast('Đã tạo thực đơn cả tuần mới (giữ nguyên các món đã khóa)!');
  };

  const handleSwapWeeklySlotFood = async (
    dateKey: string,
    slotType: MealType
  ) => {
    const targetCal = profile?.targetCalories || 2000;
    const nextDays = currentWeeklyPlan.days.map((day) => {
      if (day.dateKey !== dateKey) return day;
      const currentSlot = day.slots.find((s) => s.slotType === slotType);
      const newFood = pickFoodForSlot(slotType, currentSlot?.foodId, profile);
      return {
        ...day,
        slots: day.slots.map((s) =>
          s.slotType === slotType
            ? rescaleSlotToTarget(
                { ...s, foodId: newFood.id, consumed: false },
                targetCal
              )
            : s
        ),
      };
    });
    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      days: nextDays,
    });
  };

  const handleToggleWeeklyLockSlot = async (
    dateKey: string,
    slotType: MealType
  ) => {
    const nextDays = currentWeeklyPlan.days.map((day) => {
      if (day.dateKey !== dateKey) return day;
      return {
        ...day,
        slots: day.slots.map((s) =>
          s.slotType === slotType ? { ...s, locked: !s.locked } : s
        ),
      };
    });
    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      days: nextDays,
    });
  };

  const handleSwapTwoWeeklySlots = async (
    from: { dateKey: string; slotType: MealType },
    to: { dateKey: string; slotType: MealType }
  ) => {
    if (from.dateKey === to.dateKey && from.slotType === to.slotType) return;
    const fromDay = currentWeeklyPlan.days.find((d) => d.dateKey === from.dateKey);
    const toDay = currentWeeklyPlan.days.find((d) => d.dateKey === to.dateKey);
    const fromSlot = fromDay?.slots.find((s) => s.slotType === from.slotType);
    const toSlot = toDay?.slots.find((s) => s.slotType === to.slotType);
    if (!fromSlot || !toSlot) return;

    const targetCal = profile?.targetCalories || 2000;
    const nextDays = currentWeeklyPlan.days.map((day) => {
      if (day.dateKey !== from.dateKey && day.dateKey !== to.dateKey) {
        return day;
      }
      return {
        ...day,
        slots: day.slots.map((s) => {
          if (day.dateKey === from.dateKey && s.slotType === from.slotType) {
            return rescaleSlotToTarget(
              { ...s, foodId: toSlot.foodId, consumed: false },
              targetCal
            );
          }
          if (day.dateKey === to.dateKey && s.slotType === to.slotType) {
            return rescaleSlotToTarget(
              { ...s, foodId: fromSlot.foodId, consumed: false },
              targetCal
            );
          }
          return s;
        }),
      };
    });

    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      days: nextDays,
    });
    showToast('Đã hoán đổi 2 bữa ăn trong tuần!');
  };

  const handleDuplicateDayInWeek = async (
    sourceDateKey: string,
    targetDateKey: string | 'all'
  ) => {
    const sourceDay = currentWeeklyPlan.days.find(
      (d) => d.dateKey === sourceDateKey
    );
    if (!sourceDay) return;

    const nextDays = currentWeeklyPlan.days.map((day) => {
      if (day.dateKey === sourceDateKey) return day;
      if (targetDateKey === 'all' || day.dateKey === targetDateKey) {
        return {
          ...day,
          slots: sourceDay.slots.map((s) => ({ ...s, consumed: false })),
        };
      }
      return day;
    });

    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      days: nextDays,
    });
    showToast(
      targetDateKey === 'all'
        ? 'Đã nhân bản thực đơn ra cả tuần!'
        : 'Đã nhân bản thực đơn sang ngày đã chọn!'
    );
  };

  const handleToggleWeeklyShoppingItem = async (key: string) => {
    const exists = currentWeeklyPlan.shoppingChecked.includes(key);
    const nextChecked = exists
      ? currentWeeklyPlan.shoppingChecked.filter((k) => k !== key)
      : [...currentWeeklyPlan.shoppingChecked, key];
    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      shoppingChecked: nextChecked,
    });
  };

  const handleClearWeeklyShoppingChecked = async () => {
    await persistWeeklyPlan({
      ...currentWeeklyPlan,
      uid: currentUid,
      shoppingChecked: [],
    });
  };

  // Body Progress & Reminder Handlers (Phase 3)
  const handleSaveBodyProgress = async (
    entry: Omit<BodyProgressEntry, 'uid' | 'id' | 'isPrivate'>,
    photoBlob?: Blob,
    photoDataUrl?: string
  ) => {
    const id = `bp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let photoUrl: string | undefined;
    let photoPath: string | undefined;
    let usedLocalFallback = false;

    if (photoBlob && photoDataUrl) {
      const uploadRes = await uploadBodyProgressPhoto(
        firebaseUser,
        id,
        photoBlob,
        photoDataUrl
      );
      photoUrl = uploadRes.photoUrl;
      photoPath = uploadRes.photoPath;
      usedLocalFallback = uploadRes.usedLocalFallback;
    }

    const fullEntry: BodyProgressEntry = {
      ...entry,
      uid: currentUid,
      id,
      isPrivate: true,
      ...(photoUrl ? { photoUrl } : {}),
      ...(photoPath ? { photoPath } : {}),
    };

    setBodyProgress((prev) =>
      [fullEntry, ...prev.filter((p) => p.id !== fullEntry.id)].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      )
    );

    if (firebaseUser && firebaseUser.emailVerified) {
      await saveBodyProgressToFirestore(firebaseUser, fullEntry);
    }

    if (typeof entry.weightKg === 'number') {
      await handleSaveWeight(entry.weightKg, entry.dateKey);
    }

    showToast(
      photoBlob && usedLocalFallback
        ? 'Đã lưu ảnh & số đo riêng tư trên thiết bị!'
        : 'Đã lưu mốc tiến độ cơ thể (chế độ riêng tư)!'
    );
  };

  const handleDeleteBodyProgress = async (entry: BodyProgressEntry) => {
    setBodyProgress((prev) => prev.filter((item) => item.id !== entry.id));
    if (firebaseUser) {
      await deleteBodyProgressFromFirestore(firebaseUser, entry);
    } else {
      removeLocalPhotoCache(entry.id);
    }
    showToast('Đã xóa mốc tiến độ cơ thể.');
  };

  const handleGrantBodyPhotoConsent = async (acceptedAtIso: string) => {
    if (!profile) return;
    await persistProfile({
      ...profile,
      bodyPhotoConsentAt: acceptedAtIso,
    });
  };

  const handleUpdateReminderSettings = async (next: ReminderSettings) => {
    const normalized: ReminderSettings = {
      ...next,
      uid: currentUid,
      settingId: 'reminders',
    };
    setReminderSettings(normalized);
    if (firebaseUser && firebaseUser.emailVerified) {
      await saveReminderSettingsToFirestore(firebaseUser, normalized);
    }
  };

  // Account Handlers
  const handleSignOut = async () => {
    await signOut(auth);
    navigateTo('/');
    showToast('Đã đăng xuất. Bạn vẫn có thể dùng chế độ dùng thử trên máy.');
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setFirebaseUser(updated);
    if (updated.emailVerified) {
      showToast('Email đã được xác minh! Đang đồng bộ dữ liệu...');
    } else {
      showToast('Email vẫn chưa xác minh. Vui lòng bấm vào liên kết trong hộp thư.');
    }
  };

  const handleDeleteAllDataAndAccount = async () => {
    if (firebaseUser) {
      await sendTelemetryActivity('deletion_requested', Boolean(profile?.onboardingCompleted));
      await deleteAllUserDataAndAccount(firebaseUser);
    } else {
      clearGuestStore();
    }
    setProfile(null);
    setLogsByDate({});
    setPlansByDate({});
    setWeeklyPlansByWeek({});
    setBodyProgress([]);
    setReminderSettings(getDefaultReminderSettings('guest'));
    setActiveTab('today');
    navigateTo('/');
    showToast('Đã xóa toàn bộ dữ liệu.');
  };

  const handleRestoreBackup = async (restored: LocalGuestStore) => {
    if (restored.profile) {
      await persistProfile(restored.profile);
    }
    if (Object.keys(restored.logsByDate).length > 0) {
      setLogsByDate(restored.logsByDate);
      if (firebaseUser && firebaseUser.emailVerified) {
        for (const log of Object.values(restored.logsByDate)) {
          await saveDailyLogToFirestore(firebaseUser, { ...log, uid: firebaseUser.uid });
        }
      }
    }
    if (Object.keys(restored.plansByDate).length > 0) {
      setPlansByDate(restored.plansByDate);
      if (firebaseUser && firebaseUser.emailVerified) {
        for (const plan of Object.values(restored.plansByDate)) {
          await saveMealPlanToFirestore(firebaseUser, { ...plan, uid: firebaseUser.uid });
        }
      }
    }
    if (Object.keys(restored.weeklyPlansByWeek).length > 0) {
      setWeeklyPlansByWeek(restored.weeklyPlansByWeek);
      if (firebaseUser && firebaseUser.emailVerified) {
        for (const wp of Object.values(restored.weeklyPlansByWeek)) {
          await saveWeeklyPlanToFirestore(firebaseUser, { ...wp, uid: firebaseUser.uid });
        }
      }
    }
    if (restored.bodyProgress.length > 0) {
      setBodyProgress(restored.bodyProgress);
    }
    if (restored.reminderSettings) {
      await handleUpdateReminderSettings(restored.reminderSettings);
    }
    showToast('Đã khôi phục dữ liệu sao lưu!');
  };

  // Loading state while auth initializes or verified cloud profile loads
  if (!authReady || (isCloudSyncedUser && !cloudLoaded && !profile)) {
    return (
      <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="font-display text-4xl font-extrabold text-[#14213D] dark:text-white">
            Bếp Macro
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Đang tải dữ liệu dinh dưỡng của bạn...
          </p>
        </div>
      </div>
    );
  }

  // Public Legal Pages (/privacy, /terms)
  if (route === '/privacy' || route === '/terms') {
    const docId = route === '/privacy' ? 'privacy' : 'terms';
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
              Đang tải tài liệu pháp lý...
            </div>
          }
        >
          <LegalPageView
            docId={docId}
            onSwitchDoc={(next) =>
              navigateTo(next === 'privacy' ? '/privacy' : '/terms')
            }
            onBack={() =>
              navigateTo(profile?.onboardingCompleted ? '/app' : '/')
            }
          />
        </Suspense>
        <ConsentBanner onOpenPrivacy={() => navigateTo('/privacy')} />
      </>
    );
  }

  // Public Nutrition Sources & Methodology Page (/sources)
  if (route === '/sources') {
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
              Đang tải nguồn dữ liệu dinh dưỡng...
            </div>
          }
        >
          <NutritionSourcesPageView
            onBack={() =>
              navigateTo(profile?.onboardingCompleted ? '/app' : '/')
            }
          />
        </Suspense>
        <ConsentBanner onOpenPrivacy={() => navigateTo('/privacy')} />
      </>
    );
  }

  // Protected Admin Portal (/admin) — strictly requires verified Firebase Auth + Custom Claim (admin/editor)
  if (route === '/admin') {
    if (firebaseUser && firebaseUser.emailVerified && !adminClaimChecked) {
      return (
        <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
          Đang kiểm tra trang...
        </div>
      );
    }

    if (!firebaseUser || !firebaseUser.emailVerified || !hasAdminClaim) {
      return (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
              404
            </div>
          }
        >
          <NotFound404View onGoHome={() => navigateTo('/')} />
        </Suspense>
      );
    }

    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
            Đang mở trang quản trị...
          </div>
        }
      >
        <AdminPortal
          user={firebaseUser}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onExitToApp={() =>
            navigateTo(profile?.onboardingCompleted ? '/app' : '/onboarding')
          }
          onGoHome={() => navigateTo('/')}
          onSignOut={handleSignOut}
        />
      </Suspense>
    );
  }

  // Landing Page for "/" (unauthenticated visitors) or "/login"
  if (!firebaseUser && (route === '/' || route === '/login')) {
    return (
      <>
        <LandingPage
          darkMode={darkMode}
          hasGuestProfile={Boolean(profile?.onboardingCompleted)}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onStartFree={() => {
            setCalculatorDraft(null);
            navigateTo('/onboarding');
          }}
          onOpenLogin={() => {
            setAuthModalMode('login');
            setAuthModalOpen(true);
          }}
          onContinueGuest={() => {
            setActiveTab('today');
            navigateTo('/app');
          }}
          onSaveCalculatorToOnboarding={(draft) => {
            setCalculatorDraft(draft);
            navigateTo('/onboarding');
          }}
          onOpenLegalPage={(docId) =>
            navigateTo(docId === 'privacy' ? '/privacy' : '/terms')
          }
          onOpenSourcesPage={() => navigateTo('/sources')}
        />
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          hasGuestData={Boolean(profile)}
          onClose={() => {
            setAuthModalOpen(false);
            if (route === '/login') {
              navigateTo('/', { replace: true });
            }
          }}
        />
        <ConsentBanner onOpenPrivacy={() => navigateTo('/privacy')} />
      </>
    );
  }

  // Onboarding or Editing Profile
  if (
    route === '/onboarding' ||
    !profile ||
    !profile.onboardingCompleted ||
    isEditingProfile
  ) {
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] flex items-center justify-center p-6 text-sm text-slate-500">
              Đang mở thiết lập hồ sơ...
            </div>
          }
        >
          <OnboardingFlow
            initialProfile={profile}
            prefillDraft={calculatorDraft}
            isEditing={isEditingProfile}
            onCancelEdit={() => setIsEditingProfile(false)}
            onComplete={handleCompleteProfile}
            onBackHome={!firebaseUser ? () => navigateTo('/') : undefined}
            onOpenAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
          />
        </Suspense>
        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          hasGuestData={Boolean(profile)}
          onClose={() => setAuthModalOpen(false)}
        />
        <ConsentBanner onOpenPrivacy={() => navigateTo('/privacy')} />
      </>
    );
  }

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'today', label: 'Hôm nay', icon: Activity },
    { id: 'menu', label: 'Thực đơn', icon: BookOpen },
    { id: 'add', label: 'Thêm món', icon: PlusCircle },
    { id: 'progress', label: 'Tiến độ', icon: BarChart3 },
    { id: 'profile', label: 'Cá nhân', icon: UserIcon },
  ];

  const handleSelectNavTab = (tab: ActiveTab) => {
    if (tab === 'add') {
      setAddMode('library');
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F3F5F9] dark:bg-[#0B1120] text-[#14213D] dark:text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar Navigation */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="font-display text-3xl font-extrabold tracking-tight text-[#14213D] dark:text-white whitespace-nowrap">
            Bếp Macro
          </span>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label="Đổi giao diện sáng tối"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-[#FFA400]" />
            ) : (
              <Moon className="w-4 h-4 text-[#2F6BFF]" />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Điều hướng chính">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#14213D] text-white dark:bg-slate-100 dark:text-[#14213D]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    active ? 'text-[#FF4D3D] dark:text-[#FF4D3D]' : ''
                  }`}
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {hasAdminClaim && (
            <button
              type="button"
              onClick={() => navigateTo('/admin')}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-3 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <ShieldCheck className="w-4 h-4 text-[#FF4D3D]" />
              Cổng quản trị
            </button>
          )}
          <PWAInstallButton compact />
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {firebaseUser
              ? firebaseUser.emailVerified
                ? `Đã đồng bộ · ${firebaseUser.email}`
                : `Chờ xác minh · ${firebaseUser.email}`
              : 'Chế độ dùng thử trên máy'}
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header (h-12 = 48px, keeping total mobile sticky <= 15%) */}
      <header className="no-print md:hidden sticky top-0 z-30 h-12 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between">
        <span className="font-display text-2xl font-extrabold tracking-tight text-[#14213D] dark:text-white whitespace-nowrap">
          Bếp Macro
        </span>
        <div className="flex items-center gap-1">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label="Đổi giao diện sáng tối"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-[#FFA400]" />
            ) : (
              <Moon className="w-4 h-4 text-[#2F6BFF]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-10 print:pl-0 print:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 print:max-w-none print:p-0">
          <div className="no-print mb-5 empty:hidden">
            <AnnouncementBanner scope="app" />
          </div>
          <Suspense
            fallback={
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Đang tải màn hình...
              </div>
            }
          >
            {activeTab === 'today' && (
              <DashboardToday
                profile={profile}
                todayKey={todayKey}
                todayLog={todayLog}
                logsByDate={logsByDate}
                todayPlan={todayPlan}
                streakCount={streakCount}
                onAddWater={handleAddWater}
                onSaveWeight={(w) => handleSaveWeight(w, todayKey)}
                onRemoveMeal={handleRemoveMeal}
                onUpdateMealServings={handleUpdateMealServings}
                onRemoveWorkout={handleRemoveWorkout}
                onNavigateTab={handleSelectNavTab}
                onOpenWorkoutLogger={() => {
                  setAddMode('workout');
                  setActiveTab('add');
                }}
              />
            )}

            {activeTab === 'menu' && (
              <MenuAndShopping
                profile={profile}
                todayPlan={todayPlan}
                weeklyPlan={currentWeeklyPlan}
                onUpdateDietSettings={handleUpdateDietSettings}
                onRegeneratePlan={handleRegeneratePlan}
                onSwapSlotFood={handleSwapSlotFood}
                onChangeSlotServings={handleChangeSlotServings}
                onToggleLockSlot={handleToggleLockSlot}
                onConsumeSlot={handleConsumeSlot}
                onToggleShoppingItem={handleToggleShoppingItem}
                onClearShoppingChecked={handleClearShoppingChecked}
                onRegenerateWeeklyPlan={handleRegenerateWeeklyPlan}
                onSwapWeeklySlotFood={handleSwapWeeklySlotFood}
                onToggleWeeklyLockSlot={handleToggleWeeklyLockSlot}
                onSwapTwoWeeklySlots={handleSwapTwoWeeklySlots}
                onDuplicateDayInWeek={handleDuplicateDayInWeek}
                onToggleWeeklyShoppingItem={handleToggleWeeklyShoppingItem}
                onClearWeeklyShoppingChecked={handleClearWeeklyShoppingChecked}
                onSelectDishDetail={(food, servings = 1, mealType) =>
                  setDetailDish({ food, servings, mealType })
                }
                onQuickLogFood={handleLogVietnameseFood}
              />
            )}

            {activeTab === 'add' && (
              <AddFoodView
                profile={profile}
                initialMode={addMode}
                onLogFood={handleLogVietnameseFood}
                onLogCustomFood={handleLogCustomFood}
                onLogWorkout={handleLogWorkout}
              />
            )}

            {activeTab === 'progress' && (
              <ProgressView
                profile={profile}
                logsByDate={logsByDate}
                bodyProgress={bodyProgress}
                streakCount={streakCount}
                todayKey={todayKey}
                onSaveWeight={handleSaveWeight}
                onSaveBodyProgress={handleSaveBodyProgress}
                onDeleteBodyProgress={handleDeleteBodyProgress}
                onGrantBodyPhotoConsent={handleGrantBodyPhotoConsent}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileAccountView
                user={firebaseUser}
                hasAdminAccess={hasAdminClaim}
                onOpenAdminPortal={() => navigateTo('/admin')}
                profile={profile}
                logsByDate={logsByDate}
                plansByDate={plansByDate}
                weeklyPlansByWeek={weeklyPlansByWeek}
                bodyProgress={bodyProgress}
                reminderSettings={reminderSettings}
                pushPermission={pushPermission}
                darkMode={darkMode}
                onToggleDarkMode={() => setDarkMode((d) => !d)}
                onEditProfile={() => setIsEditingProfile(true)}
                onUpdateDietSettings={handleUpdateDietSettings}
                onUpdateReminderSettings={handleUpdateReminderSettings}
                onRequestPushPermission={requestPushPermission}
                onSendTestNotification={sendTestNotification}
                onOpenAuth={(mode = 'login') => {
                  setAuthModalMode(mode);
                  setAuthModalOpen(true);
                }}
                onSignOut={handleSignOut}
                onDeleteAllDataAndAccount={handleDeleteAllDataAndAccount}
                onRefreshVerification={handleRefreshVerification}
                onRestoreBackup={handleRestoreBackup}
              />
            )}
          </Suspense>
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (5 tabs, h-16 = 64px) */}
      <nav
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Thanh điều hướng di động"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#FF4D3D]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-4 h-4 shrink-0" />
          Chế độ ngoại tuyến — Dữ liệu đang lưu trên máy
        </div>
      )}

      {/* Action Toast */}
      {toast && (
        <div className="no-print fixed bottom-20 md:bottom-6 right-4 z-50 flex items-center gap-2 rounded-xl bg-[#14213D] dark:bg-slate-100 text-white dark:text-[#14213D] px-4 py-2.5 text-xs font-semibold shadow-lg">
          <CheckCircle2 className="w-4 h-4 text-[#19B37A] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Dish Detail Modal */}
      <DishDetailModal
        food={detailDish?.food || null}
        profile={profile}
        initialServings={detailDish?.servings}
        initialMealType={detailDish?.mealType}
        onClose={() => setDetailDish(null)}
        onLogMeal={handleLogVietnameseFood}
      />

      {/* Auth Modal */}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        hasGuestData={Boolean(profile)}
        onClose={() => setAuthModalOpen(false)}
      />

      {/* Analytics Consent Banner */}
      <ConsentBanner
        hasMobileBottomNav
        onOpenPrivacy={() => navigateTo('/privacy')}
      />
    </div>
  );
}
