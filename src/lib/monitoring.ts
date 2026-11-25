import * as Sentry from '@sentry/react';

let monitoringInitialized = false;
let sentryEnabled = false;

const SENSITIVE_KEY_PATTERN =
  /email|password|token|secret|authorization|cookie|birth|photo|imagebase64|phone|uid/i;

function scrubUnknownRecord(
  obj: Record<string, unknown> | undefined
): Record<string, unknown> | undefined {
  if (!obj) return undefined;
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      cleaned[k] = '[REDACTED]';
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export function isMonitoringEnabled(): boolean {
  return sentryEnabled;
}

export function initMonitoring(): void {
  if (monitoringInitialized) return;
  monitoringInitialized = true;

  const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();
  if (!dsn) {
    return;
  }

  try {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE || 'production',
      release: import.meta.env.VITE_APP_VERSION || 'bep-macro@1.0.0',
      tracesSampleRate: 0.1,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      beforeSend(event) {
        if (event.user) {
          delete event.user.email;
          delete event.user.username;
          delete event.user.ip_address;
        }
        if (event.request?.headers) {
          event.request.headers = scrubUnknownRecord(
            event.request.headers as Record<string, unknown>
          ) as Record<string, string>;
        }
        if (event.extra) {
          event.extra = scrubUnknownRecord(event.extra);
        }
        return event;
      },
      beforeBreadcrumb(breadcrumb) {
        if (breadcrumb.category === 'fetch' || breadcrumb.category === 'xhr') {
          if (breadcrumb.data) {
            breadcrumb.data = scrubUnknownRecord(breadcrumb.data);
          }
        }
        return breadcrumb;
      },
    });
    sentryEnabled = true;
  } catch (err) {
    console.warn('Không thể khởi tạo Sentry monitoring:', err);
  }
}

export function captureAppException(
  error: unknown,
  context?: Record<string, unknown>
): void {
  const safeContext = scrubUnknownRecord(context);
  if (sentryEnabled) {
    Sentry.withScope((scope) => {
      if (safeContext) {
        scope.setExtras(safeContext);
      }
      Sentry.captureException(error);
    });
    return;
  }

  if (import.meta.env.DEV) {
    console.error('[Bếp Macro Monitor]', error, safeContext || '');
  }
}
