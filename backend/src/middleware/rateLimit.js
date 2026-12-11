export function createRateLimiter(options) {
  const { windowMs, max, keyOf, message = 'Too many requests, please try again later.' } = options;
  const store = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  }, windowMs);
  cleanupTimer.unref();

  return (req, res, next) => {
    const key = keyOf?.(req) || req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > max) {
      const retryAfterSeconds = Math.ceil((existing.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSeconds)));
      res.status(429).json({
        success: false,
        message,
      });
      return;
    }

    next();
  };
}

/** Booking changes, per signed-in driver (a whole campus can share one IP address). */
export const bookingRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 40,
  keyOf: (req) => req.user && `user:${req.user.id}`,
  message: 'You’re doing that too often. Wait a few minutes and try again.',
});

/** Account requests. Generous, because a whole campus can share one internet address. */
export const accessRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 60,
  message: 'Too many requests from this network. Please try again in an hour.',
});

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again later.',
});
