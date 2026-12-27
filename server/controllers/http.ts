import type { Request, Response } from 'express';

export const asyncRoute =
  (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response) => {
    fn(req, res).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unexpected server error';
      const cause =
        err && typeof err === 'object' && 'cause' in err && err.cause && typeof err.cause === 'object'
          ? (err.cause as { code?: unknown; message?: unknown })
          : null;
      const code = typeof cause?.code === 'string' ? cause.code : undefined;
      const causeMsg =
        typeof cause?.message === 'string'
          ? cause.message
              .replace(/(mssql|postgres(ql)?):\/\/\S+/gi, '[REDACTED_URL]')
              .replace(/(password|pwd)=[^;\s]+/gi, '$1=[REDACTED]')
          : undefined;
      res.status(400).json({ error: msg, ...(code ? { code } : {}), ...(causeMsg ? { detail: causeMsg } : {}) });
    });
  };
