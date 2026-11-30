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
      className={`res-chip ${active ? 'res-chip--selected' : ''} ${className}`}
    >
      {icon && <Icon name={icon} size={14} />}
      <span>{label}</span>
      {count !== undefined && (
        <span
          style={{
            marginLeft: '4px',
            borderRadius: '9999px',
            padding: '1px 6px',
            fontSize: '10px',
            fontWeight: 700,
            backgroundColor: active ? 'rgba(166, 25, 46, 0.15)' : 'var(--color-border)',
            color: active ? 'var(--color-primary)' : 'var(--color-text-muted)',
          }}
        >
          {count}
        </span>
      )}
    </button>
  );
};
