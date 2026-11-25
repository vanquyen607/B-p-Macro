/**
 * Shared URL & CSV sanitization helpers for both browser and Node server.
 * Prevents unsafe navigation/image schemes and spreadsheet formula execution.
 */

const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeNavigationHref(
  raw?: string | null
): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Allow same-origin root-relative paths (reject protocol-relative "//...") and in-page anchors
  if (/^\/(?!\/)/.test(trimmed) || /^#[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed.slice(0, 300);
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // Reject malformed URLs
  }
  return undefined;
}

export function sanitizeImageSrc(
  raw?: string | null,
  fallback?: string
): string | undefined {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (/^\/(?!\/)/.test(trimmed)) {
    return trimmed.slice(0, 500);
  }

  if (SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    // Reject malformed URLs
  }
  return fallback;
}

export function sanitizeCsvCell(val: unknown): string {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : '0';
  }
  const raw = String(val ?? '');
  const neutralized = /^[\s\u0000-\u001f]*[=+\-@\t\r]/.test(raw)
    ? `'${raw}`
    : raw;

  if (/[",\n\r']/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
