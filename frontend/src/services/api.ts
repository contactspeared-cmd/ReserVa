const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: 'user' | 'admin';
  memberType: 'student' | 'staff';
  idNumber?: string | null;
  college?: string | null;
  phone?: string | null;
  status: 'active' | 'suspended';
  createdAt?: string;
  vehicles?: Vehicle[];
  reservations?: Reservation[];
}

export interface Vehicle {
  id: number;
  userId: number;
  plateNumber: string;
  type: 'car' | 'motorcycle';
  make?: string | null;
  model?: string | null;
  color?: string | null;
  orCrDocument?: string | null;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string | null;
  createdAt: string;
  user?: {
    id: number;
    fullName: string;
    email: string;
    memberType: string;
    phone?: string | null;
    college?: string | null;
  };
}

export interface Zone {
  id: number;
  name: string;
  location: string;
  latitude?: number;
  longitude?: number;
  gridRows?: number;
  gridCols?: number;
  capacity: number;
  allowedVehicleType: 'car' | 'motorcycle' | 'mixed';
  operatingHours: string;
  status: 'open' | 'closed';
  totalSlots?: number;
  availableSlots?: number;
  occupiedSlots?: number;
  reservedSlots?: number;
  maintenanceSlots?: number;
  slots?: Slot[];
}

export interface Slot {
  id: number;
  zoneId: number;
  slotNumber: string;
  vehicleType: 'car' | 'motorcycle' | 'pwd';
  layoutRow?: number;
  layoutCol?: number;
  status: 'available' | 'reserved' | 'occupied' | 'maintenance';
  isAvailableInWindow?: boolean;
  zone?: {
    id: number;
    name: string;
    location: string;
  };
}

export interface Reservation {
  id: number;
  referenceCode?: string;
  userId: number;
  vehicleId: number;
  slotId: number;
  startTime: string;
  endTime: string;
  status: 'reserved' | 'occupied' | 'expired' | 'cancelled';
  createdAt: string;
  user?: {
    id: number;
    fullName: string;
    email: string;
    memberType: string;
    phone?: string | null;
  };
  vehicle?: {
    id: number;
    plateNumber: string;
    type: string;
    model?: string | null;
    color?: string | null;
  };
  slot?: {
    id: number;
    slotNumber: string;
    vehicleType: string;
    zone?: {
      id: number;
      name: string;
      location: string;
      operatingHours?: string;
    };
  };
}

export interface DashboardData {
  kpis: {
    totalSlots: number;
    availableSlots: number;
    occupiedSlots: number;
    reservedSlots: number;
    maintenanceSlots: number;
    pendingVehiclesCount: number;
    expiredTodayCount: number;
  };
  reports: {
    dailyParkings: number;
    weeklyParkings: number;
    monthlyParkings: number;
  };
  zones: {
    id: number;
    name: string;
    location: string;
    capacity: number;
    totalSlots: number;
    occupiedSlots: number;
    reservedSlots: number;
    availableSlots: number;
  }[];
  recentActivity: {
    reservations: Reservation[];
    auditLogs: {
      id: number;
      action: string;
      details?: string | null;
      createdAt: string;
      user?: { fullName: string } | null;
    }[];
  };
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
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
    throw new Error(data.message || `Request failed with status ${response.status}`);
  }

  return data as T;
}

export const api = {
  
  register: (payload: any) => request<{ success: boolean; token: string; user: User }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  login: (credentials: { email: string; password: string }) => request<{ success: boolean; token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  }),
  getMe: () => request<{ success: boolean; user: User }>('/auth/me'),
  updateMe: (payload: { fullName?: string; phone?: string; college?: string }) => request<{ success: boolean; user: User }>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }),
  logout: () => request<{ success: boolean }>('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) => request<{ success: boolean; message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  }),

  
  getMyVehicles: () => request<{ success: boolean; vehicles: Vehicle[] }>('/vehicles'),
  addVehicle: (formData: FormData) => request<{ success: boolean; message: string; vehicle: Vehicle }>('/vehicles', {
    method: 'POST',
    body: formData,
  }),
  updateVehicle: (id: number, payload: { make?: string; model?: string; color?: string }) => request<{ success: boolean; vehicle: Vehicle }>(`/vehicles/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteVehicle: (id: number) => request<{ success: boolean; message: string }>(`/vehicles/${id}`, {
    method: 'DELETE',
  }),
  getVehicleDocumentUrl: (id: number) => `${API_BASE_URL}/vehicles/${id}/document`,

  
  getAdminVehicles: (params?: { status?: string; search?: string }) => {
    const qs = new URLSearchParams(params as any).toString();
    return request<{ success: boolean; count: number; vehicles: Vehicle[] }>(`/admin/vehicles${qs ? `?${qs}` : ''}`);
  },
  verifyVehicle: (id: number, action: 'approve' | 'reject', rejectionReason?: string) => request<{ success: boolean; message: string; vehicle: Vehicle }>(`/admin/vehicles/${id}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ action, rejectionReason }),
  }),

  
  getZones: () => request<{ success: boolean; zones: Zone[] }>('/zones'),
  getZoneById: (id: number) => request<{ success: boolean; zone: Zone }>(`/zones/${id}`),
  createZone: (payload: any) => request<{ success: boolean; zone: Zone }>('/zones', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateZone: (id: number, payload: any) => request<{ success: boolean; zone: Zone }>(`/zones/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteZone: (id: number) => request<{ success: boolean; message: string }>(`/zones/${id}`, {
    method: 'DELETE',
  }),

  
  getSlots: (params?: any) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request<{ success: boolean; data: Slot[]; pagination: { total: number; page: number; limit: number; totalPages: number } }>(`/slots${qs ? `?${qs}` : ''}`);
  },
  getSlotsAvailability: () => request<{
    success: boolean;
    counts: { total: number; available: number; occupied: number; reserved: number; maintenance: number };
    zones: { zoneId: number; name: string; total: number; available: number; occupied: number; reserved: number }[];
  }>('/slots/availability'),
  createSlot: (payload: any) => request<{ success: boolean; slot: Slot }>('/slots', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  bulkCreateSlots: (payload: { zoneId: number; prefix: string; startNumber: number; endNumber: number; vehicleType: string }) => request<{ success: boolean; message: string }>('/slots/bulk', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  updateSlot: (id: number, payload: any) => request<{ success: boolean; slot: Slot }>(`/slots/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  }),
  deleteSlot: (id: number) => request<{ success: boolean; message: string }>(`/slots/${id}`, {
    method: 'DELETE',
  }),

  
  createReservation: (payload: { vehicleId: number; slotId: number; startTime: string; endTime: string }) => request<{ success: boolean; message: string; reservation: Reservation }>('/reservations', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getMyReservations: () => request<{ success: boolean; count: number; reservations: Reservation[] }>('/reservations/mine'),
  cancelReservation: (id: number) => request<{ success: boolean; message: string }>(`/reservations/${id}/cancel`, {
    method: 'PATCH',
  }),
  checkInReservation: (id: number) => request<{ success: boolean; message: string; reservation?: Reservation }>(`/reservations/${id}/check-in`, {
    method: 'POST',
  }),
  checkOutReservation: (id: number) => request<{ success: boolean; message: string; reservation?: Reservation }>(`/reservations/${id}/check-out`, {
    method: 'POST',
  }),
  extendReservation: (id: number, minutes: number) => request<{ success: boolean; message: string; reservation?: Reservation }>(`/reservations/${id}/extend`, {
    method: 'POST',
    body: JSON.stringify({ minutes }),
  }),

  
  getAdminReservations: (params?: any) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request<{ success: boolean; count: number; reservations: Reservation[] }>(`/admin/reservations${qs ? `?${qs}` : ''}`);
  },
  updateReservationStatus: (id: number, status: string) => request<{ success: boolean; message: string }>(`/admin/reservations/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }),

  
  getDashboard: () => request<DashboardData>('/admin/dashboard'),
  getAdminUsers: (params?: any) => {
    const qs = new URLSearchParams(params || {}).toString();
    return request<{ success: boolean; count: number; users: User[] }>(`/admin/users${qs ? `?${qs}` : ''}`);
  },
  updateUserStatus: (id: number, status: 'active' | 'suspended') => request<{ success: boolean; message: string; user: User }>(`/admin/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }),
};
