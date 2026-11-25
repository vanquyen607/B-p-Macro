# Bếp Macro Security Specification (Launch Hardening — Giai đoạn 1)

## 1. Data Invariants
1. **Strict Ownership Isolation (Zero-Unauthenticated Access)**: Every document in `/users/{userId}` and subcollections `/dailyLogs`, `/mealPlans`, `/weeklyPlans`, `/bodyProgress`, `/settings` belongs strictly to `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`). All unauthenticated reads, writes, and deletes are rejected.
2. **Master Gate Relational Integrity**: Subcollection documents cannot be read, created, updated, or deleted without a valid parent `/users/{userId}` document owned by the same verified UID (`isVerifiedOwner(userId)` + `get(...)` / `exists(...)`).
3. **Nutritional Safety Floor (Rule-Enforced)**: `targetCalories` must never drop below `1500` kcal for male profiles or `1200` kcal for female profiles (`(data.gender == 'male' && data.targetCalories >= 1500) || (data.gender == 'female' && data.targetCalories >= 1200)`), and `proteinPerKg` is bounded `[1.8, 2.2]`.
4. **Private-by-Default Body Progress & Storage Hardening**: All `bodyProgress` documents enforce `isPrivate == true`, owner-only `get`/`list`/`write`/`delete`, and corresponding Firebase Storage files at `/progress_photos/{userId}/{fileName}` allow ONLY verified owner `uid == userId`, formats `image/jpeg | image/png | image/webp`, and size `<= 2 MB` (`2 * 1024 * 1024` bytes).
5. **Consent & Health Gate Fields**: `birthDate` (`YYYY-MM-DD`), `hasChronicCondition`, `healthWarningAcknowledged`, `termsAcceptedAt`, and `bodyPhotoConsentAt` are strictly type- and length-validated.
6. **Path & Array Bounding**: Document IDs (`userId`, `entryId`, `settingId`) match `^[a-zA-Z0-9_\-]+$`, `dateKey`/`weekKey` match `^\d{4}-\d{2}-\d{2}$`, `meals.size() <= 50`, `workouts.size() <= 20`, `slots.size() <= 8`, `days.size() <= 7`, `items.size() <= 12`.
7. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`, and `createdAt` and `uid` are immutable on updates.

## 2. The "Dirty Dozen+" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user profile read**: User A calls `get(/users/userB)`.
2. **User directory scraping**: Authenticated user calls `list(/users)`.
3. **Unauthenticated read/write**: Unauthenticated client (`auth: null`) reads `/users/userA` or deletes `/users/userA/dailyLogs/2026-11-19`.
4. **Unverified email write**: User with `email_verified: false` attempts `setDoc(/users/uid, ...)`.
5. **UID spoofing on create**: User A creates `/users/userA` with `uid: "userB"`.
6. **Shadow ghost field injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
7. **Below-safety calorie injection**: Male User A sets `targetCalories: 1350` (below 1500 floor) or Female User A sets `targetCalories: 900`.
8. **Immutable `createdAt` tamper**: User A updates `/users/userA` changing `createdAt`.
9. **Client-forged `updatedAt`**: User A updates `/users/userA` with client timestamp instead of `request.time`.
10. **Orphaned subcollection write**: User A creates `/users/userA/dailyLogs/2026-11-19` before `/users/userA` exists.
11. **Invalid `dateKey` path poisoning**: User A writes `/users/userA/dailyLogs/bad-key-12345`.
12. **Unbounded meals array DoW attack**: User A writes `meals` array of 51+ entries.
13. **Cross-user Storage / Subcollection delete**: User A deletes `/users/userB/bodyProgress/entry1` or uploads `> 2MB` / `image/svg+xml` to `/progress_photos/userA/bad.svg`.
