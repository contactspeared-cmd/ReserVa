export function isOriginAllowed(origin: string | undefined, allowedOriginEnv?: string): boolean {
  if (!origin) return true;

  const configuredOrigins = (allowedOriginEnv || process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return configuredOrigins.includes(origin) || isLocalhost;
}

export function createCorsOriginValidator(allowedOriginEnv?: string) {
  return (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (isOriginAllowed(origin, allowedOriginEnv)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  };
}
