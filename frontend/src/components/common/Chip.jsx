import React from 'react';
import { Icon } from './Icon';

export const Chip = ({ label, active = false, count, icon, onClick, className = '', disabled = false }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-pressed={active}
    className={`res-chip ${active ? 'res-chip--selected' : ''} ${className}`.trim()}
  >
    {icon && <Icon name={icon} size={14} />}
    <span>{label}</span>
    {count !== undefined && <span className="res-chip__count">{count}</span>}
  </button>
);
