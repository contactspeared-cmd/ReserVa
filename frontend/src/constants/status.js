/**
 * Single source of truth for how a status looks and reads across the app.
 * `tone` maps to a .res-badge--{tone} class; `icon` is an <Icon> name.
 */
export const STATUS_META = {
  // Slots
  available: { label: 'Available', tone: 'available', icon: 'check' },
  reserved: { label: 'Reserved', tone: 'reserved', icon: 'clock' },
  occupied: { label: 'Occupied', tone: 'occupied', icon: 'car' },
  overstay: { label: 'Overstay', tone: 'maintenance', icon: 'warning' },
  maintenance: { label: 'Maintenance', tone: 'maintenance', icon: 'warning' },

  // Reservations
  expired: { label: 'Completed', tone: 'expired', icon: 'check' },
  cancelled: { label: 'Cancelled', tone: 'cancelled', icon: 'close' },
  no_show: { label: 'No-show', tone: 'rejected', icon: 'warning' },
  checked_in: { label: 'Checked in', tone: 'occupied', icon: 'car' },

  // Vehicles
  pending: { label: 'Pending review', tone: 'pending', icon: 'clock' },
  verified: { label: 'Verified', tone: 'verified', icon: 'check' },
  rejected: { label: 'Rejected', tone: 'rejected', icon: 'close' },

  // Accounts
  active: { label: 'Active', tone: 'available', icon: 'check' },
  suspended: { label: 'Suspended', tone: 'rejected', icon: 'close' },

  // Zones
  open: { label: 'Open', tone: 'available', icon: 'check' },
  closed: { label: 'Closed', tone: 'cancelled', icon: 'close' },
  few_left: { label: 'Filling up', tone: 'maintenance', icon: 'warning' },
  full: { label: 'Full', tone: 'occupied', icon: 'car' },

  // Waitlist
  waiting: { label: 'Waiting', tone: 'pending', icon: 'clock' },
  notified: { label: 'Slot offered', tone: 'reserved', icon: 'bell' },
  fulfilled: { label: 'Booked', tone: 'verified', icon: 'check' },
};

export function statusMeta(status) {
  const key = String(status || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  return (
    STATUS_META[key] || {
      label: status ? String(status).replace(/_/g, ' ') : 'Unknown',
      tone: 'expired',
      icon: 'info',
    }
  );
}

export const statusLabel = (status) => statusMeta(status).label;

/** Reservation groupings used by tabs and filters. */
export const ACTIVE_RESERVATION_STATUSES = ['reserved', 'occupied', 'overstay'];
export const PAST_RESERVATION_STATUSES = ['expired', 'cancelled', 'no_show'];
