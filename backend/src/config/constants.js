export const BUSINESS_RULES = {
  GRACE_PERIOD_MINUTES: parseInt(process.env.GRACE_PERIOD_MINUTES || '15', 10),

  MIN_DURATION_HOURS: 1,
  MIN_DURATION_MINUTES: parseInt(process.env.MIN_RESERVATION_MINUTES || '15', 10),
  MAX_DURATION_HOURS: parseInt(process.env.MAX_RESERVATION_HOURS || '8', 10),

  MAX_DAYS_AHEAD: parseInt(process.env.MAX_DAYS_AHEAD || '3', 10),

  MAX_VEHICLES_PER_USER: parseInt(process.env.MAX_VEHICLES_PER_USER || '3', 10),

  // Bookings must end by this time of day (minutes after midnight, campus time). 960 = 4:00 PM.
  DAILY_CUTOFF_MINUTES: parseInt(process.env.DAILY_CUTOFF_MINUTES || '960', 10),

  // How long a waitlist offer is held before passing to the next driver.
  WAITLIST_OFFER_MINUTES: parseInt(process.env.WAITLIST_OFFER_MINUTES || '20', 10),

  MAX_FILE_SIZE_BYTES: parseInt(process.env.MAX_FILE_SIZE_MB || '10', 10) * 1024 * 1024,
  ALLOWED_MIME_TYPES: ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'],
};
