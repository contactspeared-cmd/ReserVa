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
  if (n.type === 'waitlist_alternative_available' && data.slotId) {
    const q = new URLSearchParams({ zoneId: data.zoneId || '', slotId: data.slotId, alt: '1' });
    if (data.preBookingId) q.set('preBook', data.preBookingId);
    if (data.preferredZoneName) q.set('from', data.preferredZoneName);
    return `/reserve?${q.toString()}`;
  }
  if (n.type?.startsWith('staff_') && data.referenceCode) {
    return `/staff/check-in?q=${encodeURIComponent(data.referenceCode)}${data.zoneId ? `&zone=${data.zoneId}` : ''}`;
  }
  if (n.type?.startsWith('reservation_') && data.reservationId) return `/my-reservations/${data.reservationId}`;
  if (n.type?.startsWith('vehicle_')) return '/vehicles';
  if (data.link) return data.link;
  return null;
}

export const NOTIFICATION_ICON = {
  waitlist_slot_available: 'bell',
  waitlist_alternative_available: 'bell',
  reservation_confirmed: 'ticket',
  reservation_cancelled: 'close',
  reservation_no_show: 'warning',
  reservation_occupied: 'car',
  reservation_ending: 'timer',
  reservation_starting: 'timer',
  reservation_overstay: 'warning',
  reservation_expired: 'logout',
  account_faculty: 'shield',
  reservation_long_stay: 'warning',
  reservation_closing: 'warning',
  reservation_stay: 'car',
  staff_long_stay: 'warning',
  staff_overstay: 'warning',
  staff_bay_blocked: 'warning',
  staff_bay_check: 'warning',
  vehicle_verified: 'shield',
  vehicle_rejected: 'warning',
  announcement: 'megaphone',
};
