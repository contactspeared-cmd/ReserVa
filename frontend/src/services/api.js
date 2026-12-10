const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('reserva_token');
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.fieldErrors = Array.isArray(data.errors) ? data.errors : [];
    throw error;
  }

  return data;
}

export const api = {
  
  register: (payload) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  login: (credentials) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  }),
  getMe: () => request('/auth/me'),
  updateMe: (payload) => request('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword, newPassword) => request('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  }),

  
  getMyVehicles: () => request('/vehicles'),
  addVehicle: (formData) => request('/vehicles', {
    method: 'POST',
    body: formData,
  }),
  updateVehicle: (id, payload) => request(`/vehicles/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteVehicle: (id) => request(`/vehicles/${id}`, {
    method: 'DELETE',
  }),
  getVehicleDocumentUrl: (id) => `${API_BASE_URL}/vehicles/${id}/document`,

  
  getAdminVehicles: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/admin/vehicles${qs ? `?${qs}` : ''}`);
  },
  verifyVehicle: (id, action, rejectionReason) => request(`/admin/vehicles/${id}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ action, rejectionReason }),
  }),

  
  getZones: () => request('/zones'),
  getZoneById: (id) => request(`/zones/${id}`),
  createZone: (payload) => request('/zones', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateZone: (id, payload) => request(`/zones/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteZone: (id) => request(`/zones/${id}`, {
    method: 'DELETE',
  }),

  
  getSlots: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/slots${qs ? `?${qs}` : ''}`);
  },
  getSlotsAvailability: () => request('/slots/availability'),
  createSlot: (payload) => request('/slots', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  bulkCreateSlots: (payload) => request('/slots/bulk', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateSlot: (id, payload) => request(`/slots/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteSlot: (id) => request(`/slots/${id}`, {
    method: 'DELETE',
  }),

  
  createReservation: (payload) => request('/reservations', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getMyReservations: () => request('/reservations/mine'),
  cancelReservation: (id) => request(`/reservations/${id}/cancel`, {
    method: 'PATCH',
  }),
  checkInReservation: (id) => request(`/reservations/${id}/check-in`, {
    method: 'POST',
  }),
  checkOutReservation: (id) => request(`/reservations/${id}/check-out`, {
    method: 'POST',
  }),
  extendReservation: (id, minutes) => request(`/reservations/${id}/extend`, {
    method: 'POST',
    body: JSON.stringify({ minutes }),
  }),

  
  createPreBooking: (payload) => request('/prebookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getMyPreBookings: () => request('/prebookings/mine'),
  cancelPreBooking: (id) => request(`/prebookings/${id}/cancel`, {
    method: 'PATCH',
  }),

  
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, {
    method: 'PATCH',
  }),
  markAllNotificationsRead: () => request('/notifications/read-all', {
    method: 'PATCH',
  }),

  
  getAdminReservations: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/admin/reservations${qs ? `?${qs}` : ''}`);
  },
  updateReservationStatus: (id, status) => request(`/admin/reservations/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }),

  
  getDashboard: () => request('/admin/dashboard'),
  getAdminUsers: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/admin/users${qs ? `?${qs}` : ''}`);
  },
  updateUserStatus: (id, status) => request(`/admin/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }),
  updateUserRole: (id, payload) => request(`/admin/users/${id}/role`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }),

  
  getStaffDashboard: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/staff/dashboard${qs ? `?${qs}` : ''}`);
  },
  getStaffZone: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/staff/zone${qs ? `?${qs}` : ''}`);
  },
  updateStaffZone: (payload, params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/staff/zone${qs ? `?${qs}` : ''}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getStaffSlots: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/staff/slots${qs ? `?${qs}` : ''}`);
  },
  updateStaffSlot: (id, payload) => request(`/staff/slots/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }),
  getStaffReservations: (params) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request(`/staff/reservations${qs ? `?${qs}` : ''}`);
  },
  updateStaffReservationStatus: (id, status) => request(`/staff/reservations/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }),
};
