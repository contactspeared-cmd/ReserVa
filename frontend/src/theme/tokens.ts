export const WMSU_COLORS = {
  primary: '#A6192E',
  primaryHover: '#8E1527',
  primaryActive: '#7A1020',
  primaryDark: '#6B1217',
  crimson: '#A6192E',
  crimsonHover: '#8B1527',
  maroon: '#7A1020',
  tint: '#FDECEE',
  surface: '#FFFFFF',
  background: '#F7F7F8',
  border: '#E4E4E7',
  textPrimary: '#1A1A1A',
  textSecondary: '#6B6B73',
  textMuted: '#A1A1AA',
} as const;

export const STATUS_CONFIG = {
  Available: {
    label: 'Available',
    color: '#15803D',
    bgColor: '#DCFCE7',
    borderColor: '#BBF7D0',
    icon: 'check',
  },
  Reserved: {
    label: 'Reserved',
    color: '#A6192E',
    bgColor: '#FDECEE',
    borderColor: '#FCA5A5',
    icon: 'clock',
  },
  Occupied: {
    label: 'Occupied',
    color: '#27272A',
    bgColor: '#F4F4F5',
    borderColor: '#E4E4E7',
    icon: 'car',
  },
  Expired: {
    label: 'Expired',
    color: '#71717A',
    bgColor: '#F4F4F5',
    borderColor: '#E4E4E7',
    icon: 'clock',
  },
  Maintenance: {
    label: 'Maintenance',
    color: '#B45309',
    bgColor: '#FEF3C7',
    borderColor: '#FDE68A',
    icon: 'warning',
  },
  Pending: {
    label: 'Pending',
    color: '#B45309',
    bgColor: '#FEF3C7',
    borderColor: '#FDE68A',
    icon: 'clock',
  },
  Verified: {
    label: 'Verified',
    color: '#15803D',
    bgColor: '#DCFCE7',
    borderColor: '#BBF7D0',
    icon: 'check',
  },
  Rejected: {
    label: 'Rejected',
    color: '#7A1020',
    bgColor: '#FDECEE',
    borderColor: '#EBC5CB',
    icon: 'close',
  },
  Cancelled: {
    label: 'Cancelled',
    color: '#71717A',
    bgColor: '#F4F4F5',
    borderColor: '#E4E4E7',
    icon: 'close',
  },
} as const;

export type SlotStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';
export type ReservationStatus = 'reserved' | 'occupied' | 'expired' | 'cancelled';
export type VehicleVerificationStatus = 'pending' | 'verified' | 'rejected';
