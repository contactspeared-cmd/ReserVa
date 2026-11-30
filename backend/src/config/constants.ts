export const BUSINESS_RULES = {
  // Grace period before an unclaimed reservation expires (minutes)
  GRACE_PERIOD_MINUTES: parseInt(process.env.GRACE_PERIOD_MINUTES || '15', 10),
  
  // Minimum and maximum reservation duration in hours
  MIN_DURATION_HOURS: 1,
  MIN_DURATION_MINUTES: parseInt(process.env.MIN_RESERVATION_MINUTES || '15', 10),
  MAX_DURATION_HOURS: parseInt(process.env.MAX_RESERVATION_HOURS || '8', 10),
  
  // Advance reservation limit (days)
  MAX_DAYS_AHEAD: parseInt(process.env.MAX_DAYS_AHEAD || '3', 10),
  
  // Maximum vehicles registered per user
  MAX_VEHICLES_PER_USER: parseInt(process.env.MAX_VEHICLES_PER_USER || '3', 10),
  
  // File upload configuration
  MAX_FILE_SIZE_BYTES: (parseInt(process.env.MAX_FILE_SIZE_MB || '10', 10)) * 1024 * 1024,
  ALLOWED_MIME_TYPES: ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'],
} as const;
