import { ACTIVITY_OPTIONS } from '../data/vietnameseFoods';
import { getCatalogFoods } from '../services/foodCatalog';
import {
  ActivityLevel,
  DailyLog,
  Gender,
  GoalType,
  LoggedWorkout,
  MealPlanSlot,
  MealType,
  ShoppingListItem,
  UserProfile,
  VietnameseFood,
  WeeklyPlanDay,
  WorkoutExercise,
  WorkoutIntensity,
} from '../types/nutrition';

export interface NutritionCalculationInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  proteinPerKg?: number;
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  waterTargetMl: number;
  proteinPerKg: number;
  minCaloriesFloor: number;
  wasFloored: boolean;
}

export function getDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWeekStartKey(date: Date = new Date()): string {
  const d = new Date(date);
  const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  d.setDate(d.getDate() + diffToMonday);
  return getDateKey(d);
}

export function getWeekDateKeys(weekStartKey: string): string[] {
  const start = new Date(weekStartKey + 'T12:00:00');
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function getPastDateKeys(days: number, fromDate: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(fromDate);
    d.setDate(d.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

export function formatShortViDate(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
}

export function getMinCaloriesFloor(gender: Gender): number {
  return gender === 'male' ? 1500 : 1200;
}

export function calculateAgeFromBirthDate(
  birthDateStr: string,
  referenceDate: Date = new Date()
): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateStr)) {
    return 26;
  }
  const [yStr, mStr, dStr] = birthDateStr.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return 26;
  }
  let age = referenceDate.getFullYear() - y;
  const currentMonth = referenceDate.getMonth() + 1;
  const currentDay = referenceDate.getDate();
  if (currentMonth < m || (currentMonth === m && currentDay < d)) {
    age -= 1;
  }
  return Math.max(10, Math.min(110, age));
}

export function birthDateFromAge(
  age: number,
  referenceDate: Date = new Date()
): string {
  const safeAge = Math.max(10, Math.min(110, Math.round(age || 26)));
  const year = referenceDate.getFullYear() - safeAge;
  return `${year}-01-01`;
}

export function calculateNutritionTargets(
  input: NutritionCalculationInput
): NutritionTargets {
  const { gender, age, heightCm, weightKg, activityLevel, goal } = input;
  const safeAge = Math.max(10, Math.min(110, age));
  const safeHeight = Math.max(100, Math.min(250, heightCm));
  const safeWeight = Math.max(30, Math.min(300, weightKg));

  const baseBmr = 10 * safeWeight + 6.25 * safeHeight - 5 * safeAge;
  const bmr = Math.round(gender === 'male' ? baseBmr + 5 : baseBmr - 161);

  const activityObj =
    ACTIVITY_OPTIONS.find((a) => a.value === activityLevel) || ACTIVITY_OPTIONS[2];
  const tdee = Math.round(bmr * activityObj.factor);

  let rawTarget = tdee;
  if (goal === 'cut') rawTarget = Math.round(tdee * 0.8);
  if (goal === 'bulk') rawTarget = Math.round(tdee * 1.1);

  const minCaloriesFloor = getMinCaloriesFloor(gender);
  const wasFloored = rawTarget < minCaloriesFloor;
  const targetCalories = Math.max(rawTarget, minCaloriesFloor);

  const defaultProteinPerKg =
    goal === 'cut' ? 2.1 : goal === 'bulk' ? 2.0 : 1.9;
  const proteinPerKg = Math.max(
    1.8,
    Math.min(2.2, Number((input.proteinPerKg ?? defaultProteinPerKg).toFixed(1)))
  );

  const targetProtein = Math.round(safeWeight * proteinPerKg);
  const targetFat = Math.round((targetCalories * 0.25) / 9);
  const remainingCalories = Math.max(
    0,
    targetCalories - targetProtein * 4 - targetFat * 9
  );
  const targetCarbs = Math.round(remainingCalories / 4);
  const waterTargetMl = Math.round(safeWeight * 35);

  return {
    bmr,
    tdee,
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    waterTargetMl,
    proteinPerKg,
    minCaloriesFloor,
    wasFloored,
  };
}

export function estimateWorkoutCalories(
  exercise: WorkoutExercise,
  intensity: WorkoutIntensity,
  durationMin: number,
  weightKg: number
): number {
  const met = exercise.metByIntensity[intensity];
  const hours = Math.max(5, Math.min(360, durationMin)) / 60;
  return Math.round(met * weightKg * hours);
}

export function calculateWorkoutAdjustedTargets(
  profile: UserProfile,
  workouts: LoggedWorkout[] = []
) {
  const workoutCalories = workouts.reduce(
    (sum, w) => sum + Math.max(0, Math.round(Number(w.caloriesBurned) || 0)),
    0
  );
  const minFloor = getMinCaloriesFloor(profile.gender);
  const baseCalories = Math.max(minFloor, Math.round(profile.targetCalories || 0));
  const adjustedCalories = Math.max(minFloor, baseCalories + workoutCalories);

  // Allocate ~65% of workout burn to carbs for glycogen recovery, ~20% fat, ~15% protein
  const extraCarbs = Math.round((workoutCalories * 0.65) / 4);
  const extraFat = Math.round((workoutCalories * 0.2) / 9);
  const extraProtein = Math.round((workoutCalories * 0.15) / 4);

  return {
    workoutCalories,
    minFloor,
    targetCalories: adjustedCalories,
    targetProtein: Math.max(0, Math.round(profile.targetProtein || 0) + extraProtein),
    targetCarbs: Math.max(0, Math.round(profile.targetCarbs || 0) + extraCarbs),
    targetFat: Math.max(0, Math.round(profile.targetFat || 0) + extraFat),
  };
}

export function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function getFoodConflictReasons(
  food: VietnameseFood,
  profile?: Partial<UserProfile> | null
): string[] {
  if (!profile) return [];
  const reasons: string[] = [];
  const diets = profile.dietPreferences || [];
  const allergies = profile.allergies || [];
  const disliked = profile.dislikedFoods || [];

  for (const diet of diets) {
    if (!food.dietFlags.includes(diet)) {
      const labelMap: Record<string, string> = {
        vegetarian: 'Không phải món chay',
        vegan: 'Không thuần chay',
        'low-carb': 'Nhiều tinh bột',
        'high-protein': 'Đạm chưa cao',
        'gluten-free': 'Có gluten',
        'dairy-free': 'Có chế phẩm sữa',
      };
      reasons.push(labelMap[diet] || diet);
    }
  }

  for (const allergen of allergies) {
    if (food.allergens.includes(allergen)) {
      reasons.push(`Dị ứng: ${allergen}`);
    }
  }

  const normName = normalizeVietnamese(food.name);
  const normIngs = food.ingredients
    .map((i) => normalizeVietnamese(i.name))
    .join(' ');
  for (const item of disliked) {
    const normItem = normalizeVietnamese(item);
    if (normItem && (normName.includes(normItem) || normIngs.includes(normItem))) {
      reasons.push(`Tránh ăn: ${item}`);
    }
  }

  return reasons;
}

export function filterFoodsByPreferences(
  foods: VietnameseFood[],
  profile?: Partial<UserProfile> | null
): VietnameseFood[] {
  if (!profile) return foods;
  return foods.filter((f) => getFoodConflictReasons(f, profile).length === 0);
}

const SLOT_CALORIE_SHARES: Record<MealType, number> = {
  breakfast: 0.25,
  lunch: 0.35,
  dinner: 0.3,
  snack: 0.1,
};

export function clampServings(value: number): number {
  const clamped = Math.max(0.5, Math.min(2.0, value));
  return Math.round(clamped * 4) / 4;
}

export function scaleFoodMacros(food: VietnameseFood, servings: number) {
  return {
    calories: Math.round(food.calories * servings),
    protein: Math.round(food.protein * servings),
    carbs: Math.round(food.carbs * servings),
    fat: Math.round(food.fat * servings),
  };
}

export function pickFoodForSlot(
  slotType: MealType,
  excludeFoodId?: string,
  profile?: Partial<UserProfile> | null
): VietnameseFood {
  const catalog = getCatalogFoods();
  const eligible = filterFoodsByPreferences(catalog, profile);
  const bySlot = eligible.filter(
    (f) => f.mealTypes.includes(slotType) && f.id !== excludeFoodId
  );
  const fallbackSlot = eligible.filter((f) => f.mealTypes.includes(slotType));
  const pool =
    bySlot.length > 0
      ? bySlot
      : fallbackSlot.length > 0
      ? fallbackSlot
      : eligible.length > 0
      ? eligible
      : catalog.filter((f) => f.mealTypes.includes(slotType));

  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] || catalog[0];
}

export function generateDailyMealPlan(
  targetCalories: number,
  existingSlots?: MealPlanSlot[],
  profile?: Partial<UserProfile> | null
): MealPlanSlot[] {
  const catalog = getCatalogFoods();
  const slotTypes: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const usedIds = new Set<string>();

  const lockedMap = new Map<MealType, MealPlanSlot>();
  if (existingSlots) {
    for (const s of existingSlots) {
      if (s.locked) {
        lockedMap.set(s.slotType, s);
        usedIds.add(s.foodId);
      }
    }
  }

  const eligibleAll = filterFoodsByPreferences(catalog, profile);
  const sourcePool = eligibleAll.length > 0 ? eligibleAll : catalog;

  return slotTypes.map((slotType) => {
    const locked = lockedMap.get(slotType);
    if (locked) {
      return locked;
    }

    const candidates = sourcePool.filter(
      (f) => f.mealTypes.includes(slotType) && !usedIds.has(f.id)
    );
    const slotFallback = sourcePool.filter((f) => f.mealTypes.includes(slotType));
    const pool =
      candidates.length > 0
        ? candidates
        : slotFallback.length > 0
        ? slotFallback
        : sourcePool;

    const food = pool[Math.floor(Math.random() * pool.length)] || catalog[0];
    usedIds.add(food.id);

    const slotTargetCal = targetCalories * SLOT_CALORIE_SHARES[slotType];
    const servings = clampServings(slotTargetCal / Math.max(1, food.calories));

    return {
      slotType,
      foodId: food.id,
      servings,
      locked: false,
      consumed: false,
    };
  });
}

export function generateWeeklyMealPlan(
  weekStartKey: string,
  targetCalories: number,
  existingDays?: WeeklyPlanDay[],
  profile?: Partial<UserProfile> | null
): WeeklyPlanDay[] {
  const dateKeys = getWeekDateKeys(weekStartKey);
  const existingMap = new Map<string, MealPlanSlot[]>();
  if (existingDays) {
    for (const d of existingDays) {
      existingMap.set(d.dateKey, d.slots);
    }
  }

  return dateKeys.map((dateKey) => ({
    dateKey,
    slots: generateDailyMealPlan(
      targetCalories,
      existingMap.get(dateKey),
      profile
    ),
  }));
}

export function rescaleSlotToTarget(
  slot: MealPlanSlot,
  targetCalories: number
): MealPlanSlot {
  const catalog = getCatalogFoods();
  const food = catalog.find((f) => f.id === slot.foodId);
  if (!food) return slot;
  const slotTargetCal = targetCalories * SLOT_CALORIE_SHARES[slot.slotType];
  return {
    ...slot,
    servings: clampServings(slotTargetCal / Math.max(1, food.calories)),
  };
}

export function aggregateShoppingList(
  slots: MealPlanSlot[],
  checkedKeys: string[]
): ShoppingListItem[] {
  const catalog = getCatalogFoods();
  const map = new Map<string, ShoppingListItem>();
  const checkedSet = new Set(checkedKeys);

  for (const slot of slots) {
    const food = catalog.find((f) => f.id === slot.foodId);
    if (!food) continue;

    for (const ing of food.ingredients) {
      const key = `${ing.name.toLowerCase()}__${ing.unit.toLowerCase()}`;
      const scaledAmount = Math.round(ing.amount * slot.servings * 10) / 10;
      const existing = map.get(key);
      if (existing) {
        existing.amount = Math.round((existing.amount + scaledAmount) * 10) / 10;
      } else {
        map.set(key, {
          key,
          name: ing.name,
          amount: scaledAmount,
          unit: ing.unit,
          category: ing.category,
          checked: checkedSet.has(key),
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.category.localeCompare(b.category, 'vi')
  );
}

export function aggregateWeeklyShoppingList(
  days: WeeklyPlanDay[],
  checkedKeys: string[]
): ShoppingListItem[] {
  const allSlots = days.flatMap((d) => d.slots);
  return aggregateShoppingList(allSlots, checkedKeys);
}

export function computeStreak(
  logsByDate: Record<string, DailyLog>,
  todayKey: string = getDateKey()
): number {
  const hasActivity = (log?: DailyLog) =>
    Boolean(
      log &&
        (log.meals.length > 0 ||
          (log.workouts && log.workouts.length > 0) ||
          log.waterMl > 0 ||
          (log.weightKg && log.weightKg > 0))
    );

  let streak = 0;
  const cursor = new Date(todayKey + 'T12:00:00');

  if (!hasActivity(logsByDate[todayKey])) {
    cursor.setDate(cursor.getDate() - 1);
  }

  for (let i = 0; i < 365; i++) {
    const key = getDateKey(cursor);
    if (hasActivity(logsByDate[key])) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}
