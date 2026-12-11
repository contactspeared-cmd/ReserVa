export const BUSINESS_RULES = {
  GRACE_PERIOD_MINUTES: parseInt(process.env.GRACE_PERIOD_MINUTES || '15', 10),

  MIN_DURATION_HOURS: 1,
  MIN_DURATION_MINUTES: parseInt(process.env.MIN_RESERVATION_MINUTES || '15', 10),
  MAX_DURATION_HOURS: parseInt(process.env.MAX_RESERVATION_HOURS || '8', 10),

  MAX_DAYS_AHEAD: parseInt(process.env.MAX_DAYS_AHEAD || '3', 10),

  MAX_VEHICLES_PER_USER: parseInt(process.env.MAX_VEHICLES_PER_USER || '3', 10),

  // Bookings must end by this time of day (minutes after midnight, campus time). 960 = 4:00 PM.
  DAILY_CUTOFF_MINUTES: parseInt(process.env.DAILY_CUTOFF_MINUTES || '960', 10),

  // The one extension may run past the booking cut-off until this time (same day). 1080 = 6:00 PM.
  EXTENSION_CUTOFF_MINUTES: parseInt(process.env.EXTENSION_CUTOFF_MINUTES || '1080', 10),

  // Campus closes: staff can't let anyone stay later than this. 1200 = 8:00 PM.
  CAMPUS_CLOSE_MINUTES: parseInt(process.env.CAMPUS_CLOSE_MINUTES || '1200', 10),

  // Parked this long after the originally booked end: staff contact the driver.
  LONG_STAY_MINUTES: parseInt(process.env.LONG_STAY_MINUTES || '120', 10),

  // How long a waitlist offer is held before passing to the next driver.
  WAITLIST_OFFER_MINUTES: parseInt(process.env.WAITLIST_OFFER_MINUTES || '20', 10),

  // Minutes after the end time before staff are alerted about a car that has not left.
  OVERSTAY_GRACE_MINUTES: parseInt(process.env.OVERSTAY_GRACE_MINUTES || '15', 10),

  // Self check-in: the phone must report a position within this many metres of the bay.
  CHECKIN_RADIUS_M: parseInt(process.env.CHECKIN_RADIUS_M || '30', 10),

  // This many no-shows in 30 days pauses booking for NO_SHOW_COOLDOWN_DAYS. 0 turns it off.
  NO_SHOW_STRIKES: parseInt(process.env.NO_SHOW_STRIKES || '3', 10),
  NO_SHOW_COOLDOWN_DAYS: parseInt(process.env.NO_SHOW_COOLDOWN_DAYS || '3', 10),

  MAX_FILE_SIZE_BYTES: parseInt(process.env.MAX_FILE_SIZE_MB || '10', 10) * 1024 * 1024,
  ALLOWED_MIME_TYPES: ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'],
};

/** Reservation states that hold a bay. An overstay still has a car in it. */
export const ACTIVE_RESERVATION_STATUSES = ['reserved', 'occupied', 'overstay'];

/** While a car overstays, new bookings on that bay starting within this many minutes are refused. */
export const OVERSTAY_BLOCK_MINUTES = 60;
