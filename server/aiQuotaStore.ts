import fs from 'fs';
import path from 'path';
import { getAIRuntimeConfig } from './runtimeConfigStore.ts';

export type AICallerTier = 'account' | 'guest';

export interface AICallerIdentity {
  tier: AICallerTier;
  actorKey: string;
  ipKey: string;
}

export interface AIQuotaStatus {
  tier: AICallerTier;
  limit: number;
  used: number;
  remaining: number;
  dateKey: string;
  resetAtIso: string;
  resetLabel: string;
}

interface PersistedQuotaFile {
  // dateKey -> actorOrIpKey -> usedCount
  days: Record<string, Record<string, number>>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const QUOTA_FILE = path.join(DATA_DIR, 'ai-usage.json');

// Sliding-window & cooldown timestamps in memory (keyed by actorKey & ipKey)
const recentAttempts = new Map<string, number[]>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadQuotaFile(): PersistedQuotaFile {
  ensureDataDir();
  try {
    if (!fs.existsSync(QUOTA_FILE)) {
      return { days: {} };
    }
    const raw = fs.readFileSync(QUOTA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedQuotaFile>;
    if (!parsed || typeof parsed.days !== 'object' || !parsed.days) {
      return { days: {} };
    }
    return { days: parsed.days };
  } catch {
    return { days: {} };
  }
}

function saveQuotaFile(store: PersistedQuotaFile, currentDateKey: string): void {
  ensureDataDir();
  // Keep only the last 3 days so the file stays tiny
  const sortedDates = Object.keys(store.days).sort();
  const prunedDays: Record<string, Record<string, number>> = {};
  for (const dk of sortedDates) {
    if (dk >= currentDateKey || sortedDates.indexOf(dk) >= sortedDates.length - 3) {
      prunedDays[dk] = store.days[dk];
    }
  }
  const tmpFile = `${QUOTA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify({ days: prunedDays }, null, 2), 'utf8');
  fs.renameSync(tmpFile, QUOTA_FILE);
}

/**
 * Trả về ngày hiện tại theo múi giờ Việt Nam (UTC+7), định dạng YYYY-MM-DD,
 * cùng mốc ISO của 00:00 ngày kế tiếp theo giờ Việt Nam.
 */
export function getVietnamDayInfo(now: Date = new Date()): {
  dateKey: string;
  resetAtIso: string;
  resetLabel: string;
} {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnShifted = new Date(now.getTime() + vnOffsetMs);
  const year = vnShifted.getUTCFullYear();
  const month = String(vnShifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vnShifted.getUTCDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;

  const nextMidnightVnInUtcMs =
    Date.UTC(
      vnShifted.getUTCFullYear(),
      vnShifted.getUTCMonth(),
      vnShifted.getUTCDate() + 1,
      0,
      0,
      0,
      0
    ) - vnOffsetMs;

  const resetDate = new Date(nextMidnightVnInUtcMs);
  const diffMs = Math.max(60_000, resetDate.getTime() - now.getTime());
  const totalMinutes = Math.ceil(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const countdown =
    hours > 0
      ? `còn ${hours} giờ ${minutes > 0 ? `${minutes} phút` : ''}`.trim()
      : `còn ${minutes} phút`;

  return {
    dateKey,
    resetAtIso: resetDate.toISOString(),
    resetLabel: `00:00 ngày mai (${countdown})`,
  };
}

function getLimitForTier(tier: AICallerTier): number {
  const cfg = getAIRuntimeConfig();
  return tier === 'account' ? cfg.dailyLimitAccount : cfg.dailyLimitGuest;
}

function readActorUsedCount(
  dayMap: Record<string, number>,
  caller: AICallerIdentity
): number {
  const actorUsed = dayMap[caller.actorKey] || 0;
  if (caller.tier === 'guest') {
    // Kết hợp theo dõi IP đối với khách dùng thử để hạn chế xóa cookie/localStorage lấy thêm lượt
    const ipGuestKey = `guest_ip:${caller.ipKey}`;
    const ipUsed = dayMap[ipGuestKey] || 0;
    return Math.max(actorUsed, ipUsed);
  }
  return actorUsed;
}

export function getAIQuotaStatus(caller: AICallerIdentity): AIQuotaStatus {
  const dayInfo = getVietnamDayInfo();
  const store = loadQuotaFile();
  const dayMap = store.days[dayInfo.dateKey] || {};
  const limit = getLimitForTier(caller.tier);
  const used = readActorUsedCount(dayMap, caller);
  const remaining = Math.max(0, limit - used);

  return {
    tier: caller.tier,
    limit,
    used,
    remaining,
    dateKey: dayInfo.dateKey,
    resetAtIso: dayInfo.resetAtIso,
    resetLabel: dayInfo.resetLabel,
  };
}

export function checkAntiSpamRateLimit(caller: AICallerIdentity): {
  allowed: boolean;
  retryAfterSec?: number;
  message?: string;
} {
  const cfg = getAIRuntimeConfig();
  const burstWindowMs = 60_000;
  const now = Date.now();
  const keys = [caller.actorKey, `rate_ip:${caller.ipKey}`];

  for (const key of keys) {
    const timestamps = (recentAttempts.get(key) || []).filter(
      (t) => now - t < burstWindowMs
    );

    if (timestamps.length > 0) {
      const last = timestamps[timestamps.length - 1];
      const elapsed = now - last;
      if (elapsed < cfg.minCooldownMs) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil((cfg.minCooldownMs - elapsed) / 1000)
        );
        return {
          allowed: false,
          retryAfterSec,
          message: `Bạn đang gửi yêu cầu hơi nhanh. Vui lòng đợi ${retryAfterSec} giây rồi thử lại.`,
        };
      }
    }

    if (timestamps.length >= cfg.burstMaxRequests) {
      const oldest = timestamps[0];
      const retryAfterSec = Math.max(
        1,
        Math.ceil((burstWindowMs - (now - oldest)) / 1000)
      );
      return {
        allowed: false,
        retryAfterSec,
        message: `Bạn đã gửi quá nhiều yêu cầu liên tiếp trong 1 phút. Vui lòng đợi ${retryAfterSec} giây trước khi thử lại.`,
      };
    }
  }

  for (const key of keys) {
    const timestamps = (recentAttempts.get(key) || []).filter(
      (t) => now - t < burstWindowMs
    );
    timestamps.push(now);
    recentAttempts.set(key, timestamps);
  }

  return { allowed: true };
}

export function consumeAIQuotaTurn(caller: AICallerIdentity): {
  allowed: boolean;
  quota: AIQuotaStatus;
  message?: string;
} {
  const dayInfo = getVietnamDayInfo();
  const store = loadQuotaFile();
  const dayMap = { ...(store.days[dayInfo.dateKey] || {}) };
  const limit = getLimitForTier(caller.tier);
  const used = readActorUsedCount(dayMap, caller);

  if (used >= limit) {
    const quota: AIQuotaStatus = {
      tier: caller.tier,
      limit,
      used,
      remaining: 0,
      dateKey: dayInfo.dateKey,
      resetAtIso: dayInfo.resetAtIso,
      resetLabel: dayInfo.resetLabel,
    };

    const cfg = getAIRuntimeConfig();
    const guestHint =
      caller.tier === 'guest'
        ? ` Bạn có thể đăng nhập miễn phí để có ${cfg.dailyLimitAccount} lượt/ngày hoặc `
        : ' ';

    return {
      allowed: false,
      quota,
      message: `Bạn đã dùng hết ${limit}/${limit} lượt AI hôm nay.${guestHint}quay lại sau ${dayInfo.resetLabel} (hoặc chọn từ thư viện món Việt / nhập tay miễn phí).`,
    };
  }

  const nextUsed = used + 1;
  dayMap[caller.actorKey] = nextUsed;
  if (caller.tier === 'guest') {
    dayMap[`guest_ip:${caller.ipKey}`] = nextUsed;
  }

  store.days[dayInfo.dateKey] = dayMap;
  saveQuotaFile(store, dayInfo.dateKey);

  return {
    allowed: true,
    quota: {
      tier: caller.tier,
      limit,
      used: nextUsed,
      remaining: Math.max(0, limit - nextUsed),
      dateKey: dayInfo.dateKey,
      resetAtIso: dayInfo.resetAtIso,
      resetLabel: dayInfo.resetLabel,
    },
  };
}

export function refundAIQuotaTurn(caller: AICallerIdentity): AIQuotaStatus {
  const dayInfo = getVietnamDayInfo();
  const store = loadQuotaFile();
  const dayMap = { ...(store.days[dayInfo.dateKey] || {}) };
  const currentActor = dayMap[caller.actorKey] || 0;
  if (currentActor > 0) {
    dayMap[caller.actorKey] = currentActor - 1;
  }
  if (caller.tier === 'guest') {
    const ipKey = `guest_ip:${caller.ipKey}`;
    const currentIp = dayMap[ipKey] || 0;
    if (currentIp > 0) {
      dayMap[ipKey] = currentIp - 1;
    }
  }
  store.days[dayInfo.dateKey] = dayMap;
  saveQuotaFile(store, dayInfo.dateKey);
  return getAIQuotaStatus(caller);
}

export function getTodayAIUsageSummary(
  targetDateKey: string = getVietnamDayInfo().dateKey
): {
  dateKey: string;
  totalCallsToday: number;
  byActor: Record<string, number>;
} {
  const store = loadQuotaFile();
  const rawDay = store.days[targetDateKey] || {};
  const byActor: Record<string, number> = {};
  let totalCallsToday = 0;

  for (const [key, count] of Object.entries(rawDay)) {
    // Tránh đếm trùng guest_ip:* với guest:*
    if (key.startsWith('guest_ip:')) continue;
    const safeCount = Math.max(0, Number(count) || 0);
    byActor[key] = safeCount;
    totalCallsToday += safeCount;
  }

  return {
    dateKey: targetDateKey,
    totalCallsToday,
    byActor,
  };
}

export function clearUserQuotaUsage(uid: string): void {
  const store = loadQuotaFile();
  const actorKey = `uid:${uid}`;
  let changed = false;
  for (const dayMap of Object.values(store.days)) {
    if (actorKey in dayMap) {
      delete dayMap[actorKey];
      changed = true;
    }
  }
  if (changed) {
    saveQuotaFile(store, getVietnamDayInfo().dateKey);
  }
}
