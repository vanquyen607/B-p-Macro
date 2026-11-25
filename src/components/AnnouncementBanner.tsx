import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { usePublicConfig } from '../services/publicConfig';
import { SystemAnnouncement } from '../types/nutrition';
import { sanitizeNavigationHref } from '../utils/urlSafety';

const DISMISS_KEY = 'bepmacro_dismissed_banners_v1';

function readDismissed(): Record<string, boolean> {
  if (typeof sessionStorage === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(DISMISS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export const AnnouncementBanner: React.FC<{
  scope: 'landing' | 'app';
}> = ({ scope }) => {
  const publicConfig = usePublicConfig();
  const [dismissed, setDismissed] = useState<Record<string, boolean>>(() =>
    readDismissed()
  );

  const visible = publicConfig.announcements.filter((ann) => {
    if (!ann.enabled) return false;
    if (ann.target !== 'all' && ann.target !== scope) return false;
    const key = `${ann.id}:${ann.updatedAt}`;
    return !dismissed[key];
  });

  if (visible.length === 0) return null;

  const handleDismiss = (ann: SystemAnnouncement) => {
    const key = `${ann.id}:${ann.updatedAt}`;
    const next = { ...dismissed, [key]: true };
    setDismissed(next);
    try {
      sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-2">
      {visible.map((ann) => {
        const toneStyles =
          ann.tone === 'warning'
            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
            : ann.tone === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
            : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-[#14213D] dark:text-blue-100';

        const Icon =
          ann.tone === 'warning'
            ? AlertTriangle
            : ann.tone === 'success'
            ? CheckCircle2
            : Info;

        const iconColor =
          ann.tone === 'warning'
            ? 'text-[#D97706]'
            : ann.tone === 'success'
            ? 'text-[#16A34A]'
            : 'text-[#2F6BFF]';

        return (
          <div
            key={ann.id}
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs ${toneStyles}`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
              <div className="min-w-0 leading-relaxed">
                <span className="font-bold">{ann.title}: </span>
                <span>{ann.message}</span>
                {(() => {
                  const safeHref = sanitizeNavigationHref(ann.ctaUrl);
                  if (!ann.ctaLabel || !safeHref) return null;
                  const isExternal = safeHref.startsWith('http');
                  return (
                    <a
                      href={safeHref}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer' : undefined}
                      className="ml-2 inline-flex items-center gap-0.5 font-bold underline underline-offset-2"
                    >
                      {ann.ctaLabel}
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  );
                })()}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDismiss(ann)}
              aria-label="Đóng thông báo"
              className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded-lg opacity-70 hover:opacity-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
