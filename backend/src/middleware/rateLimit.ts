import rateLimit from 'express-rate-limit';

/**
 * Stricter per-route limiter for POST /api/auth/login (P0-5):
 * 10 attempts per 15 minutes, keyed by client IP + login identifier, so
 * one account cannot be brute-forced and one IP cannot spray many
 * accounts. Successful logins do not consume the budget.
 *
 * Requires app.set('trust proxy', 1) so req.ip is the real client IP
 * behind Render's load balancer (see app.ts).
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const identifier =
      typeof (req.body as { identifier?: unknown } | undefined)?.identifier === 'string'
        ? ((req.body as { identifier: string }).identifier.trim().toLowerCase() || 'unknown')
        : 'unknown';
    return `${req.ip ?? 'unknown'}:${identifier}`;
  },
  handler: (_req, res) => {
    res.status(429).json({
      error: 'Too many login attempts. Please try again in 15 minutes.',
    });
  },
});
