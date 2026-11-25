import { useEffect, useState } from 'react';
import { DEFAULT_LANDING_CMS } from '../data/landingDefaults';
import { PublicRuntimeConfig } from '../types/nutrition';

const PUBLIC_CONFIG_CACHE_KEY = 'bepmacro_public_config_v1';

const DEFAULT_PUBLIC_CONFIG: PublicRuntimeConfig = {
  aiEnabled: true,
  aiDisabledMessage:
    'Tính năng AI đang tạm nghỉ để bảo trì. Bạn vẫn có thể chọn món từ thư viện hoặc nhập tay miễn phí.',
  announcements: [],
  landingCms: DEFAULT_LANDING_CMS,
};

let activePublicConfig: PublicRuntimeConfig = DEFAULT_PUBLIC_CONFIG;
const listeners = new Set<() => void>();

function loadCachedPublicConfig(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(PUBLIC_CONFIG_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PublicRuntimeConfig>;
    if (parsed && parsed.landingCms?.hero?.headline) {
      activePublicConfig = {
        aiEnabled: parsed.aiEnabled !== false,
        aiDisabledMessage:
          parsed.aiDisabledMessage || DEFAULT_PUBLIC_CONFIG.aiDisabledMessage,
        announcements: Array.isArray(parsed.announcements)
          ? parsed.announcements
          : [],
        landingCms: {
          hero: {
            ...DEFAULT_LANDING_CMS.hero,
            ...(parsed.landingCms.hero || {}),
          },
          gallery:
            Array.isArray(parsed.landingCms.gallery) &&
            parsed.landingCms.gallery.length > 0
              ? parsed.landingCms.gallery
              : DEFAULT_LANDING_CMS.gallery,
          faqs:
            Array.isArray(parsed.landingCms.faqs) &&
            parsed.landingCms.faqs.length > 0
              ? parsed.landingCms.faqs
              : DEFAULT_LANDING_CMS.faqs,
          updatedAt: parsed.landingCms.updatedAt,
        },
      };
    }
  } catch {
    // ignore cache read errors
  }
}

loadCachedPublicConfig();

export function getPublicConfig(): PublicRuntimeConfig {
  return activePublicConfig;
}

export function setPublicConfig(next: PublicRuntimeConfig): void {
  activePublicConfig = {
    aiEnabled: next.aiEnabled !== false,
    aiDisabledMessage:
      next.aiDisabledMessage || DEFAULT_PUBLIC_CONFIG.aiDisabledMessage,
    announcements: Array.isArray(next.announcements) ? next.announcements : [],
    landingCms: {
      hero: {
        ...DEFAULT_LANDING_CMS.hero,
        ...(next.landingCms?.hero || {}),
      },
      gallery:
        Array.isArray(next.landingCms?.gallery) &&
        next.landingCms.gallery.length > 0
          ? next.landingCms.gallery
          : DEFAULT_LANDING_CMS.gallery,
      faqs:
        Array.isArray(next.landingCms?.faqs) &&
        next.landingCms.faqs.length > 0
          ? next.landingCms.faqs
          : DEFAULT_LANDING_CMS.faqs,
      updatedAt: next.landingCms?.updatedAt,
    },
  };

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        PUBLIC_CONFIG_CACHE_KEY,
        JSON.stringify(activePublicConfig)
      );
    } catch {
      // ignore storage quota errors
    }
  }
  listeners.forEach((fn) => fn());
}

export async function syncPublicConfig(): Promise<PublicRuntimeConfig> {
  try {
    const { readPublicAppConfigFromFirestore } = await import('./firestoreOps');
    const fsCfg = await readPublicAppConfigFromFirestore();
    if (fsCfg) {
      setPublicConfig({
        aiEnabled: fsCfg.aiEnabled,
        aiDisabledMessage: fsCfg.aiDisabledMessage,
        announcements: fsCfg.announcements,
        landingCms: fsCfg.landingCms,
      });
      return getPublicConfig();
    }
  } catch {
    // Fallback to server public config if Firestore is unavailable
  }

  if (typeof fetch === 'undefined') return getPublicConfig();
  try {
    const res = await fetch('/api/config/public');
    if (!res.ok) return getPublicConfig();
    const data = (await res.json()) as PublicRuntimeConfig;
    if (data && data.landingCms) {
      setPublicConfig(data);
    }
  } catch {
    // offline keeps cached/default config
  }
  return getPublicConfig();
}

export function usePublicConfig(): PublicRuntimeConfig {
  const [cfg, setCfg] = useState<PublicRuntimeConfig>(() => getPublicConfig());

  useEffect(() => {
    const onChange = () => setCfg(getPublicConfig());
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  return cfg;
}
