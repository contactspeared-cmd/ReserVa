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

  let modifier = 'res-badge--available';
  let iconName: IconName = 'check';

  if (norm === 'available') {
    modifier = 'res-badge--available';
    iconName = 'check';
  } else if (norm === 'reserved') {
    modifier = 'res-badge--reserved';
    iconName = 'clock';
  } else if (norm === 'occupied') {
    modifier = 'res-badge--occupied';
    iconName = 'car';
  } else if (norm === 'expired') {
    modifier = 'res-badge--expired';
    iconName = 'clock';
  } else if (norm === 'maintenance') {
    modifier = 'res-badge--maintenance';
    iconName = 'warning';
  } else if (norm === 'pending') {
    modifier = 'res-badge--pending';
    iconName = 'clock';
  } else if (norm === 'verified') {
    modifier = 'res-badge--verified';
    iconName = 'check';
  } else if (norm === 'rejected') {
    modifier = 'res-badge--rejected';
    iconName = 'close';
  } else if (norm === 'cancelled') {
    modifier = 'res-badge--cancelled';
    iconName = 'close';
  }

  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span className={`res-badge ${modifier} ${className}`}>
      <Icon name={iconName} size={iconSize} />
      <span>{status}</span>
    </span>
  );
};
