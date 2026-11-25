import test from 'node:test';
import assert from 'node:assert/strict';
import { VIETNAMESE_FOODS } from '../src/data/vietnameseFoods.ts';
import {
  generateDailyMealPlan,
  getFoodConflictReasons,
} from '../src/utils/nutrition.ts';
import { parseAndValidateBackupJSON } from '../src/utils/backup.ts';
import { getVietnamDayInfo } from '../server/aiQuotaStore.ts';
import type { UserProfile } from '../src/types/nutrition.ts';

test('generateDailyMealPlan excludes allergens and non-vegan foods when profile specifies them', () => {
  const veganNoPeanutProfile: UserProfile = {
    uid: 'u-test',
    email: 'vegan@example.com',
    displayName: 'Minh Chay',
    gender: 'male',
    age: 28,
    heightCm: 172,
    weightKg: 65,
    activityLevel: 'moderate',
    goal: 'maintain',
    proteinPerKg: 1.9,
    isPregnantOrNursing: false,
    dietPreferences: ['vegan'],
    allergies: ['đậu phộng', 'hải sản'],
    bmr: 1600,
    tdee: 2480,
    targetCalories: 2480,
    targetProtein: 124,
    targetCarbs: 340,
    targetFat: 69,
    waterTargetMl: 2275,
    onboardingCompleted: true,
    streakCount: 0,
    lastLoggedDate: '',
  };

  const slots = generateDailyMealPlan(2480, undefined, veganNoPeanutProfile);
  assert.equal(slots.length, 4);

  for (const slot of slots) {
    assert.ok(
      slot.servings >= 0.5 && slot.servings <= 2.0,
      `Serving ${slot.servings} must stay within [0.5, 2.0]`
    );
    const food = VIETNAMESE_FOODS.find((f) => f.id === slot.foodId);
    assert.ok(food, `Food ${slot.foodId} should exist`);
    const conflicts = getFoodConflictReasons(food, veganNoPeanutProfile);
    assert.equal(
      conflicts.length,
      0,
      `Generated food ${food.name} had conflicts: ${conflicts.join(', ')}`
    );
  }
});

test('parseAndValidateBackupJSON enforces gender calorie floors and rejects invalid JSON', () => {
  assert.throws(
    () => parseAndValidateBackupJSON('not-valid-json'),
    /không hợp lệ/i
  );

  assert.throws(
    () => parseAndValidateBackupJSON(JSON.stringify({ hello: 'world' })),
    /không phải tệp sao lưu/i
  );

  const rawBackup = JSON.stringify({
    app: 'Bếp Macro',
    profile: {
      displayName: 'Lan',
      gender: 'female',
      age: 26,
      heightCm: 160,
      weightKg: 52,
      activityLevel: 'light',
      goal: 'cut',
      proteinPerKg: 2.0,
      targetCalories: 750, // dangerously low tampered calorie target
      targetProtein: 104,
      targetCarbs: 90,
      targetFat: 25,
      waterTargetMl: 1800,
    },
    dailyLogs: {
      '2026-11-18': {
        waterMl: 2000,
        weightKg: 52.1,
        meals: [],
        workouts: [],
      },
      'bad-date-key': { waterMl: 500 },
    },
  });

  const parsed = parseAndValidateBackupJSON(rawBackup, 'uid_lan');
  assert.ok(parsed.profile);
  assert.equal(parsed.profile.uid, 'uid_lan');
  assert.equal(parsed.profile.targetCalories, 1200);
  assert.ok(parsed.logsByDate['2026-11-18']);
  assert.equal(parsed.logsByDate['bad-date-key'], undefined);
});

test('getVietnamDayInfo calculates UTC+7 dateKey and future midnight reset ISO', () => {
  // 2026-11-19T18:00:00Z -> 2026-11-20 01:00 UTC+7
  const utcEvening = new Date('2026-11-19T18:00:00Z');
  const info = getVietnamDayInfo(utcEvening);
  assert.equal(info.dateKey, '2026-11-20');
  // Next midnight VN (2026-11-21 00:00 +07:00) = 2026-11-20T17:00:00.000Z
  assert.equal(info.resetAtIso, '2026-11-20T17:00:00.000Z');
});
