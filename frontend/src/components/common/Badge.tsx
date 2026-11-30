import React from 'react';
import { Icon, IconName } from './Icon';

export type StatusType =
  | 'Available'
  | 'Reserved'
  | 'Occupied'
  | 'Expired'
  | 'Maintenance'
  | 'Pending'
  | 'Verified'
  | 'Rejected'
  | 'Cancelled'
  | string;

interface BadgeProps {
  status: StatusType;
  className?: string;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({ status, className = '', size = 'md' }) => {
  const norm = (status || '').toLowerCase().trim();

  let styles = 'bg-zinc-100 text-zinc-700 border-zinc-200';
  let iconName: IconName = 'check';

  if (norm === 'available') {
    styles = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    iconName = 'check';
  } else if (norm === 'reserved') {
    styles = 'bg-[#FDECEE] text-[#A6192E] border-red-200';
    iconName = 'clock';
  } else if (norm === 'occupied') {
    styles = 'bg-zinc-100 text-zinc-900 border-zinc-300 font-semibold';
    iconName = 'car';
  } else if (norm === 'expired') {
    styles = 'bg-zinc-100 text-zinc-500 border-zinc-200';
    iconName = 'clock';
  } else if (norm === 'maintenance') {
    styles = 'bg-amber-50 text-amber-800 border-amber-200';
    iconName = 'warning';
  } else if (norm === 'pending') {
    styles = 'bg-amber-50 text-amber-800 border-amber-200';
    iconName = 'clock';
  } else if (norm === 'verified') {
    styles = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    iconName = 'check';
  } else if (norm === 'rejected') {
    styles = 'bg-[#FDECEE] text-[#7A1020] border-[#EBC5CB]';
    iconName = 'close';
  } else if (norm === 'cancelled') {
    styles = 'bg-zinc-100 text-zinc-500 border-zinc-200 line-through';
    iconName = 'close';
  }

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs gap-1' : 'px-2.5 py-1 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium transition ${styles} ${sizeClasses} ${className}`}
    >
      <Icon name={iconName} className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{status}</span>
    </span>
  );
};
