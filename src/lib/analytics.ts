export type AnalyticsConsent = 'granted' | 'denied';

const CONSENT_STORAGE_KEY = 'bepmacro_analytics_consent_v1';
export const OPEN_CONSENT_EVENT = 'bepmacro:open-consent-banner';

const SENSITIVE_PARAM_PATTERN =
  /email|name|phone|photo|birth|token|password|uid|weight|waist|belly/i;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: string]: unknown;
  }
}

let gaScriptInjected = false;

function getMeasurementId(): string {
  return (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
}

export function isGAConfigured(): boolean {
  return Boolean(getMeasurementId());
}

export function getAnalyticsConsent(): AnalyticsConsent | null {
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'granted' || val === 'denied') return val;
    return null;
  } catch {
    return null;
  }
}

export function loadGA4IfPermitted(): void {
  const measurementId = getMeasurementId();
  if (!measurementId) return;

  const consent = getAnalyticsConsent();
  if (consent !== 'granted') {
    window[`ga-disable-${measurementId}`] = true;
    return;
  }

  window[`ga-disable-${measurementId}`] = false;

  if (gaScriptInjected) return;
  gaScriptInjected = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    anonymize_ip: true,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
    measurementId
  )}`;
  document.head.appendChild(script);
}

export function setAnalyticsConsent(consent: AnalyticsConsent): void {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, consent);
  } catch {
    // ignore
  }
  loadGA4IfPermitted();
  if (consent === 'granted') {
    trackPageView(window.location.pathname || '/');
  }
}

export function openAnalyticsPreferences(): void {
  window.dispatchEvent(new CustomEvent(OPEN_CONSENT_EVENT));
}

function sanitizeParams(
  params?: Record<string, string | number | boolean>
): Record<string, string | number | boolean> | undefined {
  if (!params) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (!SENSITIVE_PARAM_PATTERN.test(k)) {
      out[k] = v;
    }
  }
  return out;
}

export function trackPageView(pagePath: string): void {
  if (getAnalyticsConsent() !== 'granted') return;
  const measurementId = getMeasurementId();
  if (!measurementId || typeof window.gtag !== 'function') return;

  window.gtag('event', 'page_view', {
    page_path: pagePath,
    page_title: document.title,
  });
}

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (getAnalyticsConsent() !== 'granted') return;
  const measurementId = getMeasurementId();
  if (!measurementId || typeof window.gtag !== 'function') return;

  window.gtag('event', eventName, sanitizeParams(params));
}
