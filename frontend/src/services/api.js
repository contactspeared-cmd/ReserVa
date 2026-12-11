const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/** Builds a query string, dropping empty values and the "all" sentinel. */
export function toQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'all') return;
    search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

function authHeaders(extra) {
  const headers = new Headers(extra || {});
  const token = localStorage.getItem('reserva_token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.code = body?.code;
    this.errors = body?.errors;
  }
}

async function request(endpoint, options = {}) {
  const headers = authHeaders(options.headers);

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // A stored session the server no longer accepts: let the app sign out.
    if (response.status === 401 && localStorage.getItem('reserva_token') && !endpoint.startsWith('/auth/login')) {
      window.dispatchEvent(new CustomEvent('reserva:unauthorized', { detail: data }));
    }
    // Role/zone may have changed on the server: let the app re-sync the session.
    // (Not for /auth/me itself: the re-sync calls it, so a suspended account would loop forever.)
    if (response.status === 403 && localStorage.getItem('reserva_token') && !endpoint.startsWith('/auth/me')) {
      window.dispatchEvent(new CustomEvent('reserva:forbidden', { detail: data }));
    }
    throw new ApiError(data.message || `Request failed with status ${response.status}`, response.status, data);
  }

  return data;
}

/** Downloads a file from an authenticated endpoint and saves it in the browser. */
async function download(endpoint, fallbackName) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, { headers: authHeaders() });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(data.message || 'Download failed.', response.status, data);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename="?([^"]+)"?/.exec(disposition);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = match?.[1] || fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Fetches an authenticated file and returns an object URL (for previews). */
async function fetchObjectUrl(endpoint) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, { headers: authHeaders() });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(data.message || 'Could not load the file.', response.status, data);
  }
  const blob = await response.blob();
  return { url: URL.createObjectURL(blob), type: blob.type };
}

const json = (method, body) => ({ method, body: JSON.stringify(body ?? {}) });

export const api = {
  // Auth
  requestAccess: (payload) => request('/auth/request-access', json('POST', payload)),
  login: (credentials) => request('/auth/login', json('POST', credentials)),
  getMe: () => request('/auth/me'),
  updateMe: (payload) => request('/auth/me', json('PATCH', payload)),
  logout: () => request('/auth/logout', { method: 'POST' }),
  forgotPassword: (email) => request('/auth/forgot-password', json('POST', { email })),
  resetPassword: (token, password, confirmPassword) =>
    request('/auth/reset-password', json('POST', { token, password, confirmPassword })),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/change-password', json('POST', { currentPassword, newPassword })),

  // Vehicles (owner)
  getMyVehicles: () => request('/vehicles'),
  addVehicle: (formData) => request('/vehicles', { method: 'POST', body: formData }),
  /** Accepts a plain object or FormData (FormData when re-uploading the OR/CR). */
  updateVehicle: (id, payload) =>
    request(`/vehicles/${id}`, payload instanceof FormData ? { method: 'PUT', body: payload } : json('PUT', payload)),
  deleteVehicle: (id) => request(`/vehicles/${id}`, { method: 'DELETE' }),
  getVehicleDocumentUrl: (id) => `${API_BASE_URL}/vehicles/${id}/document`,
  fetchVehicleDocument: (id) => fetchObjectUrl(`/vehicles/${id}/document`),

  // Vehicles (admin)
  getAdminVehicles: (params) => request(`/admin/vehicles${toQuery(params)}`),
  bulkVerifyVehicles: (ids, action, rejectionReason) =>
    request('/admin/vehicles/bulk-verify', json('POST', { ids, action, rejectionReason })),
  verifyVehicle: (id, action, rejectionReason) =>
    request(`/admin/vehicles/${id}/verify`, json('PATCH', { action, rejectionReason })),

  // Zones
  getZones: () => request('/zones'),
  getZoneById: (id) => request(`/zones/${id}`),
  createZone: (payload) => request('/zones', json('POST', payload)),
  updateZone: (id, payload) => request(`/zones/${id}`, json('PUT', payload)),
  deleteZone: (id) => request(`/zones/${id}`, { method: 'DELETE' }),
  getZoneBayTokens: (zoneId) => request(`/admin/zones/${zoneId}/bay-tokens`),
  resyncZoneBays: (zoneId) => request(`/admin/zones/${zoneId}/bays/sync`, { method: 'POST' }),

  // Slots
  getSlots: (params) => request(`/slots${toQuery(params)}`),
  getSlotsAvailability: () => request('/slots/availability'),
  createSlot: (payload) => request('/slots', json('POST', payload)),
  bulkCreateSlots: (payload) => request('/slots/bulk', json('POST', payload)),
  updateSlot: (id, payload) => request(`/slots/${id}`, json('PUT', payload)),
  bulkSlotStatus: (ids, status) => request('/slots/bulk-status', json('PATCH', { ids, status })),
  deleteSlot: (id) => request(`/slots/${id}`, { method: 'DELETE' }),

  // Reservations (owner)
  createReservation: (payload) => request('/reservations', json('POST', payload)),
  getMyReservations: () => request('/reservations/mine'),
  getReservation: (id) => request(`/reservations/${id}`),
  cancelReservation: (id) => request(`/reservations/${id}/cancel`, { method: 'PATCH' }),
  checkInReservation: (id, proof = {}) => request(`/reservations/${id}/check-in`, json('POST', proof)),
  reportBayEmpty: (id, proof) => request(`/reservations/${id}/bay-empty`, json('POST', proof)),
  requestStay: (id, reason) => request(`/reservations/${id}/request-stay`, json('POST', { reason })),
  undoCheckOut: (id) => request(`/reservations/${id}/undo-check-out`, { method: 'POST' }),
  reportBayBlocked: (id) => request(`/reservations/${id}/bay-blocked`, { method: 'POST' }),
  checkOutReservation: (id) => request(`/reservations/${id}/check-out`, { method: 'POST' }),
  extendReservation: (id, extendMinutes) =>
    request(`/reservations/${id}/extend`, json('POST', { extendMinutes })),

  // Waitlist
  createPreBooking: (payload) => request('/prebookings', json('POST', payload)),
  getMyPreBookings: () => request('/prebookings/mine'),
  cancelPreBooking: (id) => request(`/prebookings/${id}/cancel`, { method: 'PATCH' }),

  // Notifications
  getNotifications: (params) => request(`/notifications${toQuery(params)}`),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),
  deleteNotification: (id) => request(`/notifications/${id}`, { method: 'DELETE' }),
  clearReadNotifications: () => request('/notifications/read', { method: 'DELETE' }),

  // Admin reservations
  getAdminReservations: (params) => request(`/admin/reservations${toQuery(params)}`),
  exportAdminReservations: (params) =>
    download(`/admin/reservations/export${toQuery(params)}`, 'reserva-reservations.csv'),
  updateReservationStatus: (id, status, reason, opts = {}) =>
    request(`/admin/reservations/${id}/status`, json('PATCH', { status, ...(reason ? { reason } : {}), ...(opts.override ? { override: true } : {}) })),

  // Admin dashboard & users
  getDashboard: () => request('/admin/dashboard'),
  getAdminUsers: (params) => request(`/admin/users${toQuery(params)}`),
  createAdminUser: (payload) => request('/admin/users', json('POST', payload)),
  updateUserStatus: (id, status, reason) =>
    request(`/admin/users/${id}/status`, json('PATCH', { status, ...(reason ? { reason } : {}) })),
  getAccessRequests: (params) => request(`/admin/access-requests${toQuery(params)}`),
  approveAccess: (id, payload) => request(`/admin/access-requests/${id}/approve`, json('POST', payload)),
  declineAccess: (id, reason) => request(`/admin/access-requests/${id}/decline`, json('POST', { reason })),
  resendAccessLink: (id) => request(`/admin/access-requests/${id}/resend`, { method: 'POST' }),
  setPermit: (id, permitUntil) => request(`/admin/users/${id}/permit`, json('PATCH', { permitUntil })),
  setFaculty: (ids, isFaculty) => request('/admin/users/faculty', json('PATCH', { ids, isFaculty })),
  updateUserRole: (id, payload) => request(`/admin/users/${id}/role`, json('PATCH', payload)),

  // Admin tools
  getAuditLogs: (params) => request(`/admin/audit-logs${toQuery(params)}`),
  getAdminSettings: () => request('/admin/settings'),
  updateAdminSettings: (payload) => request('/admin/settings', json('PATCH', payload)),
  getAdminReports: (params) => request(`/admin/reports${toQuery(params)}`),
  getAnnouncements: () => request('/admin/announcements'),
  sendAnnouncement: (payload) => request('/admin/announcements', json('POST', payload)),
  getAdminWaitlist: (params) => request(`/admin/waitlist${toQuery(params)}`),
  cancelAdminWaitlistEntry: (id) => request(`/admin/waitlist/${id}/cancel`, { method: 'PATCH' }),

  // Public booking rules
  getPublicRules: () => request('/rules'),

  // Staff portal. `scope` is { zoneId } for admins viewing a specific zone; staff omit it.
  getStaffDashboard: (scope) => request(`/staff/dashboard${toQuery(scope)}`),
  getStaffZone: (scope) => request(`/staff/zone${toQuery(scope)}`),
  updateStaffZone: (payload, scope) => request(`/staff/zone${toQuery(scope)}`, json('PATCH', payload)),
  getStaffSlots: (params) => request(`/staff/slots${toQuery(params)}`),
  updateStaffSlot: (id, payload, scope) => request(`/staff/slots/${id}${toQuery(scope)}`, json('PATCH', payload)),
  getStaffReservations: (params) => request(`/staff/reservations${toQuery(params)}`),
  lookupStaffVehicle: (plate, scope) => request(`/staff/vehicles/lookup${toQuery({ ...scope, plate })}`),
  createWalkIn: (payload, scope) => request(`/staff/walk-ins${toQuery(scope)}`, json('POST', payload)),
  lookupStaffReservation: (q, scope) => request(`/staff/reservations/lookup${toQuery({ ...scope, q })}`),
  getStaffLeaving: (scope) => request(`/staff/reservations/leaving${toQuery(scope)}`),
  staffBayEmpty: (id, scope) => request(`/staff/reservations/${id}/bay-empty${toQuery(scope)}`, { method: 'POST' }),
  getStaffLongStays: (scope) => request(`/staff/reservations/long-stays${toQuery(scope)}`),
  decideStay: (id, payload) => request(`/staff/reservations/${id}/stay`, json('POST', payload)),
  confirmStaffExit: (id, scope) => request(`/staff/reservations/${id}/exit${toQuery(scope)}`, { method: 'POST' }),
  scanStaffBay: (token) => request('/staff/bays/scan', json('POST', { token })),
  updateStaffReservationStatus: (id, status, scope, reason, opts = {}) =>
    request(
      `/staff/reservations/${id}/status${toQuery(scope)}`,
      json('PATCH', { status, ...(reason ? { reason } : {}), ...(opts.override ? { override: true } : {}) })
    ),
};
