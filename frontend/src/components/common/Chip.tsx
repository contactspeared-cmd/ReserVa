import React from 'react';
import { Icon, IconName } from './Icon';

export interface ChipProps {
  label: string;
  active?: boolean;
  count?: number | string;
  icon?: IconName;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
}

export const Chip: React.FC<ChipProps> = ({
  label,
  active = false,
  count,
  icon,
  onClick,
  className = '',
  disabled = false,
}) => {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition select-none ${
        active
          ? 'bg-[#A6192E] text-white shadow-xs'
          : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 active:bg-zinc-100'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      <span>{label}</span>
      {count !== undefined && (
        <span
          className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
            active ? 'bg-white/20 text-white' : 'bg-zinc-100 text-zinc-600'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
};
