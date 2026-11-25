import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

interface ParsedSentryDsn {
  envelopeUrl: string;
  publicKey: string;
}

function parseSentryDsn(rawDsn: string | undefined): ParsedSentryDsn | null {
  const trimmed = (rawDsn || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (!publicKey || !projectId) return null;
    return {
      envelopeUrl: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
      publicKey,
    };
  } catch {
    return null;
  }
}

const parsedDsn = parseSentryDsn(process.env.SENTRY_DSN);

export function isServerSentryEnabled(): boolean {
  return Boolean(parsedDsn);
}

export async function captureServerException(
  err: unknown,
  context: Record<string, unknown> = {}
): Promise<void> {
  const errorObj =
    err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Server error');

  console.error('[BepMacro Server Error]', {
    message: errorObj.message,
    context,
  });

  if (!parsedDsn) return;

  try {
    const eventId = crypto.randomUUID().replace(/-/g, '');
    const sentAt = new Date().toISOString();
    const header = JSON.stringify({
      event_id: eventId,
      sent_at: sentAt,
      dsn: process.env.SENTRY_DSN,
    });
    const itemHeader = JSON.stringify({ type: 'event' });
    const payload = JSON.stringify({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: 'node',
      level: 'error',
      environment: process.env.NODE_ENV || 'development',
      release: process.env.VITE_APP_VERSION || 'bep-macro@1.0.0',
      exception: {
        values: [
          {
            type: errorObj.name || 'Error',
            value: errorObj.message,
          },
        ],
      },
      extra: context,
    });

    const envelope = `${header}\n${itemHeader}\n${payload}\n`;
    await fetch(parsedDsn.envelopeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsedDsn.publicKey}, sentry_client=bep-macro-server/1.0`,
      },
      body: envelope,
    });
  } catch {
    // Never throw inside error monitor
  }
}

export function serverErrorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  void captureServerException(err, {
    method: req.method,
    path: req.path,
  });

  if (res.headersSent) return;
  res.status(500).json({
    error: 'Máy chủ đang gặp sự cố tạm thời. Vui lòng thử lại sau ít phút.',
  });
}
