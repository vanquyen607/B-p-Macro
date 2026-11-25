import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { AI_LIMITS } from '../config/aiLimits.ts';
import { DEFAULT_LANDING_CMS } from '../src/data/landingDefaults.ts';
import type {
  AIRuntimeConfig,
  LandingCmsContent,
  LandingFaqItem,
  LandingGalleryItem,
  PublicRuntimeConfig,
  SystemAnnouncement,
} from '../src/types/nutrition.ts';
import { sanitizeImageSrc, sanitizeNavigationHref } from '../src/utils/urlSafety.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const CONFIG_FILE = path.join(DATA_DIR, 'system-config.json');

interface PersistedSystemConfig {
  ai: AIRuntimeConfig;
  announcements: SystemAnnouncement[];
  landingCms: LandingCmsContent;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getDefaultSystemConfig(): PersistedSystemConfig {
  return {
    ai: {
      // AI (Gemini) is OFF by default for launch (owner decision 2026-11-25);
      // an admin can re-enable it from Admin Settings once a GEMINI_API_KEY is configured.
      aiEnabled: false,
      aiDisabledMessage:
        'Tính năng AI đang tạm nghỉ để bảo trì. Bạn vẫn có thể chọn món từ thư viện hoặc nhập tay miễn phí.',
      dailyLimitAccount: AI_LIMITS.dailyLimitAccount,
      dailyLimitGuest: AI_LIMITS.dailyLimitGuest,
      minCooldownMs: AI_LIMITS.minCooldownMs,
      burstMaxRequests: AI_LIMITS.burstMaxRequests,
    },
    announcements: [],
    landingCms: structuredClone(DEFAULT_LANDING_CMS),
  };
}

function loadSystemConfig(): PersistedSystemConfig {
  const defaults = getDefaultSystemConfig();
  try {
    ensureDataDir();
    if (!fs.existsSync(CONFIG_FILE)) return defaults;
    const raw = JSON.parse(
      fs.readFileSync(CONFIG_FILE, 'utf8')
    ) as Partial<PersistedSystemConfig>;

    const aiRaw = raw.ai || ({} as Partial<AIRuntimeConfig>);
    const ai: AIRuntimeConfig = {
      aiEnabled: aiRaw.aiEnabled !== false,
      aiDisabledMessage:
        typeof aiRaw.aiDisabledMessage === 'string' && aiRaw.aiDisabledMessage.trim()
          ? aiRaw.aiDisabledMessage.trim().slice(0, 260)
          : defaults.ai.aiDisabledMessage,
      dailyLimitAccount: Math.max(
        1,
        Math.min(100, Math.round(Number(aiRaw.dailyLimitAccount) || defaults.ai.dailyLimitAccount))
      ),
      dailyLimitGuest: Math.max(
        0,
        Math.min(
          50,
          Number.isFinite(Number(aiRaw.dailyLimitGuest))
            ? Math.round(Number(aiRaw.dailyLimitGuest))
            : defaults.ai.dailyLimitGuest
        )
      ),
      minCooldownMs: Math.max(
        1000,
        Math.min(30000, Math.round(Number(aiRaw.minCooldownMs) || defaults.ai.minCooldownMs))
      ),
      burstMaxRequests: Math.max(
        2,
        Math.min(30, Math.round(Number(aiRaw.burstMaxRequests) || defaults.ai.burstMaxRequests))
      ),
      updatedAt: aiRaw.updatedAt,
      updatedByEmail: aiRaw.updatedByEmail,
    };

    const announcements = Array.isArray(raw.announcements) ? raw.announcements : [];

    const cmsRaw = raw.landingCms || ({} as Partial<LandingCmsContent>);
    const heroRaw = cmsRaw.hero || defaults.landingCms.hero;
    const landingCms: LandingCmsContent = {
      hero: {
        badgeText: String(heroRaw.badgeText || defaults.landingCms.hero.badgeText).slice(0, 140),
        headline: String(heroRaw.headline || defaults.landingCms.hero.headline).slice(0, 140),
        subheadline: String(heroRaw.subheadline || defaults.landingCms.hero.subheadline).slice(0, 320),
        primaryCtaText: String(
          heroRaw.primaryCtaText || defaults.landingCms.hero.primaryCtaText
        ).slice(0, 60),
        secondaryCtaText: String(
          heroRaw.secondaryCtaText || defaults.landingCms.hero.secondaryCtaText
        ).slice(0, 60),
      },
      gallery:
        Array.isArray(cmsRaw.gallery) && cmsRaw.gallery.length > 0
          ? cmsRaw.gallery
          : defaults.landingCms.gallery,
      faqs:
        Array.isArray(cmsRaw.faqs) && cmsRaw.faqs.length > 0
          ? cmsRaw.faqs
          : defaults.landingCms.faqs,
      updatedAt: cmsRaw.updatedAt,
    };

    return { ai, announcements, landingCms };
  } catch {
    return defaults;
  }
}

function saveSystemConfig(cfg: PersistedSystemConfig): void {
  ensureDataDir();
  const tmpPath = `${CONFIG_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cfg, null, 2), 'utf8');
  fs.renameSync(tmpPath, CONFIG_FILE);
}

// --- AI Runtime Config ---
export function getAIRuntimeConfig(): AIRuntimeConfig {
  return loadSystemConfig().ai;
}

export function updateAIRuntimeConfig(
  patch: Partial<AIRuntimeConfig>,
  adminEmail: string
): AIRuntimeConfig {
  const cfg = loadSystemConfig();
  const prev = cfg.ai;
  const next: AIRuntimeConfig = {
    aiEnabled:
      patch.aiEnabled !== undefined ? Boolean(patch.aiEnabled) : prev.aiEnabled,
    aiDisabledMessage:
      typeof patch.aiDisabledMessage === 'string' && patch.aiDisabledMessage.trim()
        ? patch.aiDisabledMessage.trim().slice(0, 260)
        : prev.aiDisabledMessage,
    dailyLimitAccount:
      patch.dailyLimitAccount !== undefined
        ? Math.max(1, Math.min(100, Math.round(Number(patch.dailyLimitAccount) || 1)))
        : prev.dailyLimitAccount,
    dailyLimitGuest:
      patch.dailyLimitGuest !== undefined
        ? Math.max(0, Math.min(50, Math.round(Number(patch.dailyLimitGuest) || 0)))
        : prev.dailyLimitGuest,
    minCooldownMs:
      patch.minCooldownMs !== undefined
        ? Math.max(1000, Math.min(30000, Math.round(Number(patch.minCooldownMs) || 4000)))
        : prev.minCooldownMs,
    burstMaxRequests:
      patch.burstMaxRequests !== undefined
        ? Math.max(2, Math.min(30, Math.round(Number(patch.burstMaxRequests) || 5)))
        : prev.burstMaxRequests,
    updatedAt: new Date().toISOString(),
    updatedByEmail: adminEmail.slice(0, 150),
  };

  cfg.ai = next;
  saveSystemConfig(cfg);
  return next;
}

// --- System Announcements ---
const VALID_TONES = new Set<SystemAnnouncement['tone']>(['info', 'warning', 'success']);
const VALID_TARGETS = new Set<SystemAnnouncement['target']>(['all', 'landing', 'app']);

export function listAnnouncements(): SystemAnnouncement[] {
  return loadSystemConfig().announcements;
}

export function upsertAnnouncement(input: {
  id?: string;
  title: string;
  message: string;
  tone?: SystemAnnouncement['tone'];
  target?: SystemAnnouncement['target'];
  enabled?: boolean;
  ctaLabel?: string;
  ctaUrl?: string;
}): SystemAnnouncement {
  const title = String(input.title || '').trim().slice(0, 120);
  const message = String(input.message || '').trim().slice(0, 320);
  if (title.length < 2 || message.length < 4) {
    throw new Error('Tiêu đề (>=2 ký tự) và nội dung thông báo (>=4 ký tự) là bắt buộc.');
  }

  const safeCtaUrl = sanitizeNavigationHref(input.ctaUrl);

  const cfg = loadSystemConfig();
  const now = new Date().toISOString();
  const existingIdx = input.id
    ? cfg.announcements.findIndex((a) => a.id === input.id)
    : -1;

  const record: SystemAnnouncement = {
    id:
      existingIdx >= 0
        ? cfg.announcements[existingIdx].id
        : `ann_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
    title,
    message,
    tone: VALID_TONES.has(input.tone as SystemAnnouncement['tone'])
      ? (input.tone as SystemAnnouncement['tone'])
      : 'info',
    target: VALID_TARGETS.has(input.target as SystemAnnouncement['target'])
      ? (input.target as SystemAnnouncement['target'])
      : 'all',
    enabled: input.enabled !== false,
    ...(input.ctaLabel && input.ctaLabel.trim()
      ? { ctaLabel: input.ctaLabel.trim().slice(0, 40) }
      : {}),
    ...(safeCtaUrl ? { ctaUrl: safeCtaUrl } : {}),
    updatedAt: now,
  };

  if (existingIdx >= 0) {
    cfg.announcements[existingIdx] = record;
  } else {
    cfg.announcements.unshift(record);
  }
  cfg.announcements = cfg.announcements.slice(0, 20);
  saveSystemConfig(cfg);
  return record;
}

export function deleteAnnouncement(id: string): SystemAnnouncement | null {
  const cfg = loadSystemConfig();
  const idx = cfg.announcements.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  const [removed] = cfg.announcements.splice(idx, 1);
  saveSystemConfig(cfg);
  return removed;
}

// --- Landing CMS ---
export function getLandingCmsContent(): LandingCmsContent {
  return loadSystemConfig().landingCms;
}

export function updateLandingCmsContent(
  patch: Partial<LandingCmsContent>
): LandingCmsContent {
  const cfg = loadSystemConfig();
  const prev = cfg.landingCms;

  const nextHero = patch.hero
    ? {
        badgeText:
          String(patch.hero.badgeText || '').trim().slice(0, 140) || prev.hero.badgeText,
        headline:
          String(patch.hero.headline || '').trim().slice(0, 140) || prev.hero.headline,
        subheadline:
          String(patch.hero.subheadline || '').trim().slice(0, 320) ||
          prev.hero.subheadline,
        primaryCtaText:
          String(patch.hero.primaryCtaText || '').trim().slice(0, 60) ||
          prev.hero.primaryCtaText,
        secondaryCtaText:
          String(patch.hero.secondaryCtaText || '').trim().slice(0, 60) ||
          prev.hero.secondaryCtaText,
      }
    : prev.hero;

  const nextGallery: LandingGalleryItem[] = Array.isArray(patch.gallery)
    ? patch.gallery
        .filter((g) => g && String(g.name || '').trim().length >= 2)
        .slice(0, 16)
        .map((g, i) => ({
          id: String(g.id || `dish-${i + 1}`).slice(0, 60),
          name: String(g.name).trim().slice(0, 120),
          serving: String(g.serving || '1 phần').trim().slice(0, 60),
          calories: Math.max(0, Math.min(5000, Math.round(Number(g.calories) || 0))),
          protein: Math.max(0, Math.min(400, Math.round(Number(g.protein) || 0))),
          carbs: Math.max(0, Math.min(600, Math.round(Number(g.carbs) || 0))),
          fat: Math.max(0, Math.min(300, Math.round(Number(g.fat) || 0))),
          imageUrl:
            sanitizeImageSrc(
              g.imageUrl,
              '/src/assets/images/com_tam_healthy_1795137204987.jpg'
            ) || '/src/assets/images/com_tam_healthy_1795137204987.jpg',
          alt: String(g.alt || g.name).trim().slice(0, 200),
        }))
    : prev.gallery;

  const nextFaqs: LandingFaqItem[] = Array.isArray(patch.faqs)
    ? patch.faqs
        .filter(
          (f) =>
            f &&
            String(f.q || '').trim().length >= 3 &&
            String(f.a || '').trim().length >= 5
        )
        .slice(0, 20)
        .map((f, i) => ({
          id: String(f.id || `faq-${i + 1}`).slice(0, 60),
          q: String(f.q).trim().slice(0, 180),
          a: String(f.a).trim().slice(0, 1000),
        }))
    : prev.faqs;

  if (nextGallery.length === 0) {
    throw new Error('Thư viện Landing phải có ít nhất 1 món ăn.');
  }
  if (nextFaqs.length === 0) {
    throw new Error('Phần Hỏi đáp Landing phải có ít nhất 1 câu hỏi.');
  }

  const nextCms: LandingCmsContent = {
    hero: nextHero,
    gallery: nextGallery,
    faqs: nextFaqs,
    updatedAt: new Date().toISOString(),
  };

  cfg.landingCms = nextCms;
  saveSystemConfig(cfg);
  return nextCms;
}

export function resetLandingCmsContent(): LandingCmsContent {
  const cfg = loadSystemConfig();
  cfg.landingCms = {
    ...structuredClone(DEFAULT_LANDING_CMS),
    updatedAt: new Date().toISOString(),
  };
  saveSystemConfig(cfg);
  return cfg.landingCms;
}

export function getPublicRuntimeConfig(): PublicRuntimeConfig {
  const cfg = loadSystemConfig();
  return {
    aiEnabled: cfg.ai.aiEnabled,
    aiDisabledMessage: cfg.ai.aiDisabledMessage,
    announcements: cfg.announcements.filter((a) => a.enabled),
    landingCms: cfg.landingCms,
  };
}
