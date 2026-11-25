export type Gender = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'athlete';

export type GoalType = 'cut' | 'maintain' | 'bulk';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type ActiveTab = 'today' | 'menu' | 'add' | 'progress' | 'profile';

export type DietPreference =
  | 'vegetarian'
  | 'vegan'
  | 'low-carb'
  | 'high-protein'
  | 'gluten-free'
  | 'dairy-free';

export type AllergenType =
  | 'hải sản'
  | 'đậu phộng'
  | 'trứng'
  | 'sữa'
  | 'đậu nành'
  | 'gluten'
  | 'mè';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  gender: Gender;
  age: number;
  birthDate?: string;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  proteinPerKg: number;
  isPregnantOrNursing: boolean;
  hasChronicCondition?: boolean;
  healthWarningAcknowledged?: boolean;
  termsAcceptedAt?: string;
  bodyPhotoConsentAt?: string;
  dietPreferences?: DietPreference[];
  allergies?: AllergenType[];
  dislikedFoods?: string[];
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  waterTargetMl: number;
  onboardingCompleted: boolean;
  streakCount: number;
  lastLoggedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type IngredientCategory =
  | 'Thịt & Cá'
  | 'Trứng & Sữa'
  | 'Tinh bột & Hạt'
  | 'Rau củ & Trái cây'
  | 'Gia vị & Khác';

export interface IngredientItem {
  name: string;
  amount: number;
  unit: string;
  category: IngredientCategory;
}

export interface VietnameseFood {
  id: string;
  name: string;
  shortDesc: string;
  mealTypes: MealType[];
  tags: ('high-protein' | 'balanced' | 'low-fat' | 'quick')[];
  dietFlags: DietPreference[];
  imageUrl: string;
  servingLabel: string;
  servingGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients: IngredientItem[];
  recipeSteps: string[];
  allergens: string[];
  source?: string;
  verificationStatus?: 'verified' | 'estimated';
  hidden?: boolean;
  updatedAt?: string;
}

export interface LoggedMeal {
  id: string;
  foodId: string;
  name: string;
  mealType: MealType;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageUrl: string;
  loggedAt: string;
  isEstimate?: boolean;
}

export type WorkoutIntensity = 'light' | 'moderate' | 'vigorous';

export interface WorkoutExercise {
  id: string;
  name: string;
  category: string;
  metByIntensity: Record<WorkoutIntensity, number>;
}

export interface LoggedWorkout {
  id: string;
  exerciseId: string;
  name: string;
  intensity: WorkoutIntensity;
  durationMin: number;
  caloriesBurned: number;
  loggedAt: string;
}

export interface DailyLog {
  uid: string;
  dateKey: string;
  waterMl: number;
  weightKg?: number;
  meals: LoggedMeal[];
  workouts?: LoggedWorkout[];
  updatedAt?: unknown;
}

export interface MealPlanSlot {
  slotType: MealType;
  foodId: string;
  servings: number;
  locked: boolean;
  consumed: boolean;
}

export interface DailyMealPlan {
  uid: string;
  dateKey: string;
  slots: MealPlanSlot[];
  shoppingChecked: string[];
  updatedAt?: unknown;
}

export interface WeeklyPlanDay {
  dateKey: string;
  slots: MealPlanSlot[];
}

export interface WeeklyMealPlan {
  uid: string;
  weekKey: string;
  days: WeeklyPlanDay[];
  shoppingChecked: string[];
  updatedAt?: unknown;
}

export interface ShoppingListItem {
  key: string;
  name: string;
  amount: number;
  unit: string;
  category: IngredientCategory;
  checked: boolean;
}

// Phase 3: Body Progress, Reminders & Multimodal AI / Barcode
export interface BodyProgressEntry {
  id: string;
  uid: string;
  dateKey: string;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  bellyCm?: number;
  hipsCm?: number;
  armCm?: number;
  thighCm?: number;
  photoUrl?: string;
  photoPath?: string;
  note?: string;
  isPrivate: true;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReminderType =
  | 'breakfast'
  | 'lunch'
  | 'snack'
  | 'dinner'
  | 'water'
  | 'weighIn'
  | 'workout';

export interface ReminderItem {
  id: string;
  type: ReminderType;
  label: string;
  time: string; // HH:mm
  enabled: boolean;
}

export interface ReminderSettings {
  uid: string;
  settingId: string; // 'reminders'
  pushEnabled: boolean;
  items: ReminderItem[];
  waterStartHour: number;
  waterEndHour: number;
  waterIntervalHours: number;
  zaloOaEnabled: boolean;
  zaloPhone?: string;
  zaloUserId?: string;
  updatedAt?: unknown;
}

export interface AIPhotoDetectedItem {
  name: string;
  estimatedGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface AIPhotoAnalysisResult {
  dishName: string;
  servingDescription: string;
  items: AIPhotoDetectedItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  confidenceNote: string;
}

export interface BarcodeProductResult {
  found: boolean;
  barcode: string;
  productName: string;
  brand: string;
  servingLabel: string;
  servingGrams: number;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  imageUrl?: string;
  message?: string;
}

export interface AIQuotaStatus {
  tier: 'account' | 'guest';
  limit: number;
  used: number;
  remaining: number;
  dateKey: string;
  resetAtIso: string;
  resetLabel: string;
}

export type AdminFeedbackStatus = 'new' | 'in_progress' | 'done';

export interface AdminFeedbackRecord {
  id: string;
  actorKey: string;
  category: 'bug' | 'feature' | 'food_data' | 'other';
  title: string;
  message: string;
  contactEmail?: string;
  status: AdminFeedbackStatus;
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

export type FoodReportStatus = 'open' | 'resolved' | 'rejected';

export interface FoodReportRecord {
  id: string;
  foodId: string;
  foodName: string;
  currentSnapshot: {
    servingLabel: string;
    servingGrams: number;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  reporterType: 'account' | 'guest';
  reporterEmail?: string;
  reason: string;
  suggestedCorrection?: string;
  status: FoodReportStatus;
  resolutionNote?: string;
  resolvedByEmail?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'editor';
  action: string;
  targetType: 'food' | 'food_report' | 'feedback' | 'user' | 'config';
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  registeredAt: string;
  lastActiveAt: string;
  status: 'active' | 'locked';
  aiUsedToday: number;
  onboardingCompleted: boolean;
  deletionRequestedAt?: string;
}

export interface AdminOverviewDailyPoint {
  dateKey: string;
  label: string;
  newUsers: number;
  activeUsers: number;
  mealsLogged: number;
  aiCalls: number;
}

export interface AdminOverviewMetrics {
  todayKey: string;
  kpis: {
    newUsersToday: number;
    dau: number;
    wau: number;
    onboardingCompletionRate: number;
    totalRegisteredUsers: number;
    totalOnboardedUsers: number;
    mealsLoggedToday: number;
    mealsLogged7d: number;
    aiCallsToday: number;
    openFoodReports: number;
    openFeedback: number;
  };
  series: AdminOverviewDailyPoint[];
}

export interface AIRuntimeConfig {
  aiEnabled: boolean;
  aiDisabledMessage: string;
  dailyLimitAccount: number;
  dailyLimitGuest: number;
  minCooldownMs: number;
  burstMaxRequests: number;
  updatedAt?: string;
  updatedByEmail?: string;
}

export interface SystemAnnouncement {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'warning' | 'success';
  target: 'all' | 'landing' | 'app';
  enabled: boolean;
  ctaLabel?: string;
  ctaUrl?: string;
  updatedAt: string;
}

export interface LandingHeroContent {
  badgeText: string;
  headline: string;
  subheadline: string;
  primaryCtaText: string;
  secondaryCtaText: string;
}

export interface LandingGalleryItem {
  id: string;
  name: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageUrl: string;
  alt: string;
}

export interface LandingFaqItem {
  id: string;
  q: string;
  a: string;
}

export interface LandingCmsContent {
  hero: LandingHeroContent;
  gallery: LandingGalleryItem[];
  faqs: LandingFaqItem[];
  updatedAt?: string;
}

export interface PublicRuntimeConfig {
  aiEnabled: boolean;
  aiDisabledMessage: string;
  announcements: SystemAnnouncement[];
  landingCms: LandingCmsContent;
}

export interface AdminMonthlyReport {
  month: string; // YYYY-MM
  summary: {
    daysWithActivity: number;
    totalNewUsers: number;
    avgDau: number;
    peakDau: number;
    totalMealsLogged: number;
    totalAiCalls: number;
    totalOnboardingCompleted: number;
    feedbackCreated: number;
    foodReportsCreated: number;
  };
  days: Array<{
    dateKey: string;
    newUsers: number;
    activeUsers: number;
    mealsLogged: number;
    aiCalls: number;
    onboardingCompleted: number;
  }>;
}

