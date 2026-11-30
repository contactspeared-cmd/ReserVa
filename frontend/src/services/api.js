const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const STORAGE_KEY = 'reserva_user';

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCurrentUser(user) {
  if (user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function clearAuth() {
  localStorage.removeItem(STORAGE_KEY);
}

export async function apiRequest(endpoint, options = {}) {
  const currentUser = getCurrentUser();
  const headers = {
    'Content-Type': 'application/json',
    ...(currentUser?.id ? {
      'X-User-Id': String(currentUser.id),
      'X-User-Role': currentUser.role || 'user'
    } : {}),
    ...options.headers,
  };

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || data.error || 'Request failed';
    const error = new Error(errorMsg);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const authApi = {
  async register({ name, email, password }) {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  async login({ email, password }) {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data && data.id) {
      setCurrentUser(data);
    }
    return data;
  },

  logout() {
    clearAuth();
  },
};

export const adminApi = {
  // Live dashboard overview & reports
  getStats() {
    return apiRequest('/admin/stats');
  },
  getReports() {
    return apiRequest('/admin/reports');
  },

  // Disputes management (Admin)
  getAllDisputes() {
    return apiRequest('/disputes/admin');
  },
  updateDispute(id, data) {
    return apiRequest(`/disputes/admin/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // Zones CRUD
  getZones() {
    return apiRequest('/zones');
  },
  createZone(data) {
    return apiRequest('/zones', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateZone(id, data) {
    return apiRequest(`/zones/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteZone(id) {
    return apiRequest(`/zones/${id}`, {
      method: 'DELETE',
    });
  },

  // Slots CRUD
  getSlots(zoneId) {
    const query = zoneId ? `?zone_id=${zoneId}` : '';
    return apiRequest(`/slots${query}`);
  },
  createSlot(data) {
    return apiRequest('/slots', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateSlot(id, data) {
    return apiRequest(`/slots/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  deleteSlot(id) {
    return apiRequest(`/slots/${id}`, {
      method: 'DELETE',
    });
  },

  // Reservations
  getReservations() {
    return apiRequest('/reservations');
  },
  updateReservationStatus(id, status) {
    return apiRequest(`/reservations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  deleteReservation(id) {
    return apiRequest(`/reservations/${id}`, {
      method: 'DELETE',
    });
  },

  // Vehicles review queue
  getAllVehicles() {
    return apiRequest('/vehicles/all');
  },
  verifyVehicle(id) {
    return apiRequest(`/vehicles/${id}/verify`, {
      method: 'PATCH',
    });
  },
  rejectVehicle(id, reason) {
    return apiRequest(`/vehicles/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  },
  deleteVehicle(id) {
    return apiRequest(`/vehicles/${id}`, {
      method: 'DELETE',
    });
  },
};

export const userApi = {
  // Available zones & slots
  getZones() {
    return apiRequest('/zones');
  },
  getSlots(zoneId) {
    const query = zoneId ? `?zone_id=${zoneId}` : '';
    return apiRequest(`/slots${query}`);
  },

  // User personal vehicles
  getMyVehicles() {
    return apiRequest('/vehicles');
  },
  addVehicle({ plate_number, vehicle_type, model }) {
    return apiRequest('/vehicles', {
      method: 'POST',
      body: JSON.stringify({ plate_number, vehicle_type, model }),
    });
  },
  deleteVehicle(id) {
    return apiRequest(`/vehicles/${id}`, {
      method: 'DELETE',
    });
  },

  // User personal reservations
  getMyReservations() {
    return apiRequest('/reservations/mine');
  },
  createReservation({ vehicle_id, slot_id, start_time, end_time, parking_duration_minutes, leeway_minutes }) {
    return apiRequest('/reservations', {
      method: 'POST',
      body: JSON.stringify({ vehicle_id, slot_id, start_time, end_time, parking_duration_minutes, leeway_minutes }),
    });
  },
  cancelReservation(id) {
    return apiRequest(`/reservations/${id}/cancel`, {
      method: 'PATCH',
    });
  },
  occupyReservation(id) {
    return apiRequest(`/reservations/${id}/occupy`, {
      method: 'PATCH',
    });
  },
  vacateReservation(id) {
    return apiRequest(`/reservations/${id}/vacate`, {
      method: 'PATCH',
    });
  },

  // Disputes & appeals (User)
  createDispute({ type, reference_id, subject, description }) {
    return apiRequest('/disputes', {
      method: 'POST',
      body: JSON.stringify({ type, reference_id, subject, description }),
    });
  },
  getMyDisputes() {
    return apiRequest('/disputes/mine');
  },
};
