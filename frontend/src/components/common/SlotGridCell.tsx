import React from 'react';
import { Icon } from './Icon';
import { SlotStatus } from '../../theme/tokens';

export interface SlotGridCellProps {
  slotNumber: string;
  status: SlotStatus;
  vehicleType: 'car' | 'motorcycle' | 'pwd';
  isYours?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

export const SlotGridCell: React.FC<SlotGridCellProps> = ({
  slotNumber,
  status,
  vehicleType,
  isYours = false,
  isSelected = false,
  onClick,
  disabled = false,
  className = '',
}) => {
  let styleClasses = 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300';
  let badgeLabel = 'Available';

  if (isYours) {
    styleClasses = 'border-[#A6192E] bg-[#A6192E] text-white shadow-xs';
    badgeLabel = 'Yours';
  } else if (isSelected) {
    styleClasses = 'border-[#A6192E] bg-[#FDECEE] text-[#A6192E] ring-2 ring-[#A6192E] shadow-xs';
    badgeLabel = 'Selected';
  } else {
    switch (status) {
      case 'available':
        styleClasses =
          'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-300';
        badgeLabel = 'Available';
        break;
      case 'reserved':
        styleClasses = 'border-red-200 bg-[#FDECEE] text-[#A6192E] cursor-not-allowed';
        badgeLabel = 'Reserved';
        break;
      case 'occupied':
        styleClasses = 'border-zinc-300 bg-zinc-200 text-zinc-700 cursor-not-allowed';
        badgeLabel = 'Occupied';
        break;
      case 'maintenance':
        styleClasses = 'border-amber-200 bg-amber-50 text-amber-800 cursor-not-allowed';
        badgeLabel = 'Maintenance';
        break;
    }
  }

  const isClickable = !disabled && (status === 'available' || isSelected || isYours);

  return (
    <button
      type="button"
      disabled={!isClickable}
      onClick={isClickable ? onClick : undefined}
      aria-label={`Slot ${slotNumber}, ${vehicleType}, ${badgeLabel}`}
      className={`group relative flex min-h-[52px] min-w-[72px] flex-col items-center justify-center rounded-xl border p-2 text-center transition select-none ${styleClasses} ${
        isClickable ? 'cursor-pointer active:scale-95' : 'cursor-not-allowed opacity-85'
      } ${className}`}
    >
      <div className="flex items-center gap-1">
        <span className="text-xs font-bold tracking-tight">{slotNumber}</span>
        {vehicleType === 'motorcycle' ? (
          <Icon name="motorcycle" className="h-3 w-3 opacity-75" />
        ) : vehicleType === 'pwd' ? (
          <Icon name="pwd" className="h-3 w-3 opacity-75" />
        ) : null}
      </div>
      <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider opacity-90">
        {badgeLabel}
      </span>
    </button>
  );
};
