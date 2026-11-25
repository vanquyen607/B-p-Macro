import {
  BodyProgressEntry,
  DailyLog,
  DailyMealPlan,
  ReminderSettings,
  UserProfile,
  WeeklyMealPlan,
} from '../types/nutrition';

export interface ParsedBackupStore {
  profile: UserProfile | null;
  logsByDate: Record<string, DailyLog>;
  plansByDate: Record<string, DailyMealPlan>;
  weeklyPlansByWeek: Record<string, WeeklyMealPlan>;
  bodyProgress: BodyProgressEntry[];
  reminderSettings: ReminderSettings;
}

export function createDefaultReminders(uid: string = 'guest'): ReminderSettings {
  return {
    uid,
    settingId: 'reminders',
    pushEnabled: false,
    items: [
      { id: 'r_breakfast', type: 'breakfast', label: 'Bữa sáng', time: '07:30', enabled: true },
      { id: 'r_lunch', type: 'lunch', label: 'Bữa trưa', time: '11:45', enabled: true },
      { id: 'r_snack', type: 'snack', label: 'Bữa phụ', time: '15:30', enabled: false },
      { id: 'r_dinner', type: 'dinner', label: 'Bữa tối', time: '18:30', enabled: true },
      { id: 'r_weigh', type: 'weighIn', label: 'Cân nặng buổi sáng', time: '07:00', enabled: true },
      { id: 'r_workout', type: 'workout', label: 'Tập luyện', time: '17:30', enabled: true },
    ],
    waterStartHour: 8,
    waterEndHour: 21,
    waterIntervalHours: 2,
    zaloOaEnabled: false,
    zaloPhone: '',
    zaloUserId: '',
  };
}

export function parseAndValidateBackupJSON(
  rawText: string,
  targetUid: string = 'guest'
): ParsedBackupStore {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Tệp JSON không hợp lệ hoặc bị hỏng định dạng.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Cấu trúc tệp sao lưu không hợp lệ.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'Bếp Macro' && !obj.profile && !obj.dailyLogs) {
    throw new Error('Đây không phải tệp sao lưu của ứng dụng Bếp Macro.');
  }

  let restoredProfile: UserProfile | null = null;
  if (obj.profile && typeof obj.profile === 'object') {
    const rawProf = obj.profile as Partial<UserProfile>;
    const gender = rawProf.gender === 'female' ? 'female' : 'male';
    const minFloor = gender === 'male' ? 1500 : 1200;
    const rawCal = Number(rawProf.targetCalories) || minFloor;
    const safeGoal =
      rawProf.goal === 'cut' || rawProf.goal === 'bulk'
        ? rawProf.goal
        : 'maintain';

    restoredProfile = {
      uid: targetUid,
      email: typeof rawProf.email === 'string' ? rawProf.email.slice(0, 150) : '',
      displayName:
        typeof rawProf.displayName === 'string' && rawProf.displayName.trim()
          ? rawProf.displayName.trim().slice(0, 80)
          : 'Bạn tập',
      gender,
      age: Math.max(10, Math.min(110, Math.round(Number(rawProf.age) || 26))),
      ...(typeof rawProf.birthDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawProf.birthDate)
        ? { birthDate: rawProf.birthDate }
        : {}),
      heightCm: Math.max(
        100,
        Math.min(250, Math.round(Number(rawProf.heightCm) || 170))
      ),
      weightKg: Math.max(
        30,
        Math.min(300, Number((Number(rawProf.weightKg) || 65).toFixed(1)))
      ),
      activityLevel:
        rawProf.activityLevel === 'sedentary' ||
        rawProf.activityLevel === 'light' ||
        rawProf.activityLevel === 'moderate' ||
        rawProf.activityLevel === 'active' ||
        rawProf.activityLevel === 'athlete'
          ? rawProf.activityLevel
          : 'moderate',
      goal: safeGoal,
      proteinPerKg: Math.max(
        1.8,
        Math.min(2.2, Number((Number(rawProf.proteinPerKg) || 2.0).toFixed(1)))
      ),
      isPregnantOrNursing: Boolean(rawProf.isPregnantOrNursing),
      hasChronicCondition: Boolean(rawProf.hasChronicCondition),
      healthWarningAcknowledged: Boolean(rawProf.healthWarningAcknowledged),
      dietPreferences: Array.isArray(rawProf.dietPreferences)
        ? rawProf.dietPreferences.slice(0, 10)
        : [],
      allergies: Array.isArray(rawProf.allergies)
        ? rawProf.allergies.slice(0, 20)
        : [],
      dislikedFoods: Array.isArray(rawProf.dislikedFoods)
        ? rawProf.dislikedFoods.slice(0, 30).map((s) => String(s).slice(0, 60))
        : [],
      bmr: Math.max(500, Math.min(6000, Math.round(Number(rawProf.bmr) || 1500))),
      tdee: Math.max(700, Math.min(10000, Math.round(Number(rawProf.tdee) || 2000))),
      targetCalories: Math.max(minFloor, Math.min(10000, Math.round(rawCal))),
      targetProtein: Math.max(
        20,
        Math.min(600, Math.round(Number(rawProf.targetProtein) || 130))
      ),
      targetCarbs: Math.max(
        0,
        Math.min(1500, Math.round(Number(rawProf.targetCarbs) || 200))
      ),
      targetFat: Math.max(
        10,
        Math.min(400, Math.round(Number(rawProf.targetFat) || 55))
      ),
      waterTargetMl: Math.max(
        500,
        Math.min(10000, Math.round(Number(rawProf.waterTargetMl) || 2200))
      ),
      onboardingCompleted: Boolean(rawProf.onboardingCompleted ?? true),
      streakCount: Math.max(0, Math.round(Number(rawProf.streakCount) || 0)),
      lastLoggedDate:
        typeof rawProf.lastLoggedDate === 'string'
          ? rawProf.lastLoggedDate.slice(0, 10)
          : '',
    };
  }

  const logsByDate: Record<string, DailyLog> = {};
  if (obj.dailyLogs && typeof obj.dailyLogs === 'object') {
    for (const [dateKey, rawLog] of Object.entries(
      obj.dailyLogs as Record<string, Partial<DailyLog>>
    )) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !rawLog) continue;
      logsByDate[dateKey] = {
        uid: targetUid,
        dateKey,
        waterMl: Math.max(0, Math.min(15000, Math.round(Number(rawLog.waterMl) || 0))),
        ...(typeof rawLog.weightKg === 'number' &&
        rawLog.weightKg >= 20 &&
        rawLog.weightKg <= 350
          ? { weightKg: Number(rawLog.weightKg.toFixed(1)) }
          : {}),
        meals: Array.isArray(rawLog.meals) ? rawLog.meals.slice(0, 50) : [],
        workouts: Array.isArray(rawLog.workouts) ? rawLog.workouts.slice(0, 20) : [],
      };
    }
  }

  const plansByDate: Record<string, DailyMealPlan> = {};
  if (obj.mealPlans && typeof obj.mealPlans === 'object') {
    for (const [dateKey, rawPlan] of Object.entries(
      obj.mealPlans as Record<string, Partial<DailyMealPlan>>
    )) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !rawPlan) continue;
      plansByDate[dateKey] = {
        uid: targetUid,
        dateKey,
        slots: Array.isArray(rawPlan.slots) ? rawPlan.slots.slice(0, 8) : [],
        shoppingChecked: Array.isArray(rawPlan.shoppingChecked)
          ? rawPlan.shoppingChecked.slice(0, 150).map((k) => String(k))
          : [],
      };
    }
  }

  const weeklyPlansByWeek: Record<string, WeeklyMealPlan> = {};
  if (obj.weeklyPlans && typeof obj.weeklyPlans === 'object') {
    for (const [weekKey, rawWp] of Object.entries(
      obj.weeklyPlans as Record<string, Partial<WeeklyMealPlan>>
    )) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(weekKey) || !rawWp) continue;
      weeklyPlansByWeek[weekKey] = {
        uid: targetUid,
        weekKey,
        days: Array.isArray(rawWp.days) ? rawWp.days.slice(0, 7) : [],
        shoppingChecked: Array.isArray(rawWp.shoppingChecked)
          ? rawWp.shoppingChecked.slice(0, 250).map((k) => String(k))
          : [],
      };
    }
  }

  const bodyProgress: BodyProgressEntry[] = Array.isArray(obj.bodyProgress)
    ? (obj.bodyProgress as BodyProgressEntry[])
        .slice(0, 120)
        .map((bp) => ({ ...bp, uid: targetUid, isPrivate: true }))
    : [];

  const reminderSettings: ReminderSettings =
    obj.reminderSettings && typeof obj.reminderSettings === 'object'
      ? {
          ...createDefaultReminders(targetUid),
          ...(obj.reminderSettings as Partial<ReminderSettings>),
          uid: targetUid,
          settingId: 'reminders',
        }
      : createDefaultReminders(targetUid);

  return {
    profile: restoredProfile,
    logsByDate,
    plansByDate,
    weeklyPlansByWeek,
    bodyProgress,
    reminderSettings,
  };
}
