import test from 'node:test';
import assert from 'node:assert/strict';
import {
  birthDateFromAge,
  calculateAgeFromBirthDate,
  calculateNutritionTargets,
  calculateWorkoutAdjustedTargets,
  getMinCaloriesFloor,
} from '../src/utils/nutrition.ts';
import { VIETNAMESE_FOODS } from '../src/data/vietnameseFoods.ts';
import { checkMacroCalorieSanity } from '../server/adminStore.ts';
import type { UserProfile } from '../src/types/nutrition.ts';

test('getMinCaloriesFloor enforces 1500 kcal for male and 1200 kcal for female', () => {
  assert.equal(getMinCaloriesFloor('male'), 1500);
  assert.equal(getMinCaloriesFloor('female'), 1200);
});

test('calculateAgeFromBirthDate handles birthday boundaries and invalid inputs safely', () => {
  const ref = new Date('2026-06-15T12:00:00Z');
  assert.equal(calculateAgeFromBirthDate('2008-06-15', ref), 18);
  assert.equal(calculateAgeFromBirthDate('2008-06-16', ref), 17);
  assert.equal(calculateAgeFromBirthDate('2010-01-01', ref), 16);
  assert.equal(calculateAgeFromBirthDate('invalid-date', ref), 26);

  const dob25 = birthDateFromAge(25, ref);
  assert.equal(dob25, '2001-01-01');
  assert.equal(calculateAgeFromBirthDate(dob25, ref), 25);
});

test('calculateNutritionTargets computes Mifflin-St Jeor BMR/TDEE and macros accurately', () => {
  // Male 70kg, 175cm, age 28, moderate (1.55), maintain
  // BMR = 10*70 + 6.25*175 - 5*28 + 5 = 700 + 1093.75 - 140 + 5 = 1658.75 -> 1659
  // TDEE = Math.round(1659 * 1.55) = 2571
  const res = calculateNutritionTargets({
    gender: 'male',
    age: 28,
    heightCm: 175,
    weightKg: 70,
    activityLevel: 'moderate',
    goal: 'maintain',
    proteinPerKg: 2.0,
  });

  assert.equal(res.bmr, 1659);
  assert.equal(res.tdee, 2571);
  assert.equal(res.targetCalories, 2571);
  assert.equal(res.wasFloored, false);
  assert.equal(res.targetProtein, 140); // 70 * 2.0
  assert.equal(res.targetFat, Math.round((2571 * 0.25) / 9)); // 71g
  assert.ok(res.targetCarbs > 0);
});

test('calculateNutritionTargets never drops below 1500 kcal (male) or 1200 kcal (female)', () => {
  const lightMaleCut = calculateNutritionTargets({
    gender: 'male',
    age: 45,
    heightCm: 160,
    weightKg: 50,
    activityLevel: 'sedentary',
    goal: 'cut',
  });
  assert.equal(lightMaleCut.minCaloriesFloor, 1500);
  assert.equal(lightMaleCut.wasFloored, true);
  assert.equal(lightMaleCut.targetCalories, 1500);

  const lightFemaleCut = calculateNutritionTargets({
    gender: 'female',
    age: 40,
    heightCm: 150,
    weightKg: 42,
    activityLevel: 'sedentary',
    goal: 'cut',
  });
  assert.equal(lightFemaleCut.minCaloriesFloor, 1200);
  assert.equal(lightFemaleCut.wasFloored, true);
  assert.equal(lightFemaleCut.targetCalories, 1200);
});

test('calculateNutritionTargets clamps proteinPerKg between 1.8 and 2.2 g/kg', () => {
  const lowProt = calculateNutritionTargets({
    gender: 'male',
    age: 26,
    heightCm: 175,
    weightKg: 80,
    activityLevel: 'active',
    goal: 'maintain',
    proteinPerKg: 1.0,
  });
  assert.equal(lowProt.proteinPerKg, 1.8);
  assert.equal(lowProt.targetProtein, Math.round(80 * 1.8));

  const highProt = calculateNutritionTargets({
    gender: 'male',
    age: 26,
    heightCm: 175,
    weightKg: 80,
    activityLevel: 'active',
    goal: 'bulk',
    proteinPerKg: 3.5,
  });
  assert.equal(highProt.proteinPerKg, 2.2);
  assert.equal(highProt.targetProtein, Math.round(80 * 2.2));
});

test('calculateWorkoutAdjustedTargets enforces gender calorie floor even on malformed inputs', () => {
  const tamperedFemaleProfile: UserProfile = {
    uid: 'u1',
    email: 'test@example.com',
    displayName: 'Test',
    gender: 'female',
    age: 25,
    heightCm: 160,
    weightKg: 52,
    activityLevel: 'sedentary',
    goal: 'maintain',
    proteinPerKg: 1.9,
    isPregnantOrNursing: false,
    bmr: 1200,
    tdee: 1440,
    targetCalories: 900, // tampered below 1200 floor
    targetProtein: 99,
    targetCarbs: 110,
    targetFat: 33,
    waterTargetMl: 1820,
    onboardingCompleted: true,
    streakCount: 0,
    lastLoggedDate: '',
  };

  const noWorkout = calculateWorkoutAdjustedTargets(tamperedFemaleProfile, []);
  assert.equal(noWorkout.minFloor, 1200);
  assert.equal(noWorkout.targetCalories, 1200);

  const negativeWorkout = calculateWorkoutAdjustedTargets(tamperedFemaleProfile, [
    {
      id: 'w1',
      exerciseId: 'run',
      name: 'Chạy bộ',
      intensity: 'moderate',
      durationMin: 30,
      caloriesBurned: -400,
      loggedAt: '2026-06-15T08:00:00Z',
    },
  ]);
  assert.equal(negativeWorkout.workoutCalories, 0);
  assert.equal(negativeWorkout.targetCalories, 1200);

  const validMale: UserProfile = {
    ...tamperedFemaleProfile,
    gender: 'male',
    targetCalories: 1500,
  };
  const withWorkout = calculateWorkoutAdjustedTargets(validMale, [
    {
      id: 'w2',
      exerciseId: 'gym',
      name: 'Tập tạ',
      intensity: 'vigorous',
      durationMin: 60,
      caloriesBurned: 400,
      loggedAt: '2026-06-15T17:00:00Z',
    },
  ]);
  assert.equal(withWorkout.workoutCalories, 400);
  assert.equal(withWorkout.targetCalories, 1900);
  assert.equal(withWorkout.targetCarbs, 110 + Math.round((400 * 0.65) / 4));
});

test('VIETNAMESE_FOODS has rich coverage (65+ dishes), unique IDs, and macro-calorie sanity', () => {
  assert.ok(VIETNAMESE_FOODS.length >= 65, `Expected >= 65 dishes, got ${VIETNAMESE_FOODS.length}`);
  const ids = new Set<string>();
  const mealCounts: Record<string, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snack: 0,
  };

  for (const food of VIETNAMESE_FOODS) {
    assert.equal(ids.has(food.id), false, `Duplicate food id: ${food.id}`);
    ids.add(food.id);
    assert.ok(food.mealTypes.length > 0, `Food ${food.id} must have mealTypes`);
    for (const m of food.mealTypes) {
      mealCounts[m] = (mealCounts[m] || 0) + 1;
    }
    const sanity = checkMacroCalorieSanity({
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
    });
    assert.equal(
      sanity.hasWarning,
      false,
      `Food ${food.id} failed macro sanity: ${sanity.message}`
    );
  }

  assert.ok(mealCounts.breakfast >= 12);
  assert.ok(mealCounts.lunch >= 25);
  assert.ok(mealCounts.dinner >= 25);
  assert.ok(mealCounts.snack >= 12);
});
