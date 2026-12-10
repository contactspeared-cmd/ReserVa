export function parseNotificationData(raw) {
  if (!raw) return null;
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

/** Where a notification should take the driver, or null when there is nothing to open. */
export function notificationTarget(n) {
  const data = parseNotificationData(n.data) || {};
  if (n.type === 'waitlist_slot_available' && data.slotId) {
    return `/reserve?zoneId=${data.zoneId || ''}&slotId=${data.slotId}`;
  }
  if (n.type?.startsWith('reservation_') && data.reservationId) return `/my-reservations/${data.reservationId}`;
  if (n.type?.startsWith('vehicle_')) return '/vehicles';
  if (data.link) return data.link;
  return null;
}

export const NOTIFICATION_ICON = {
  waitlist_slot_available: 'bell',
  reservation_confirmed: 'ticket',
  reservation_cancelled: 'close',
  reservation_no_show: 'warning',
  reservation_occupied: 'car',
  reservation_ending: 'timer',
  vehicle_verified: 'shield',
  vehicle_rejected: 'warning',
  announcement: 'megaphone',
};
