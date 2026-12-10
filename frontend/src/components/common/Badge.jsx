import React from 'react';
import { Icon } from './Icon';
import { statusMeta } from '../../constants/status';

/**
 * Status pill. Pass the raw status key (e.g. "no_show", "suspended", "open");
 * the label, colour and icon come from constants/status.js. `label` overrides the text.
 */
export const Badge = ({ status, label, className = '', size = 'md' }) => {
  const meta = statusMeta(status);
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span className={`res-badge res-badge--${meta.tone} ${size === 'sm' ? 'res-badge--sm' : ''} ${className}`.trim()}>
      <Icon name={meta.icon} size={iconSize} aria-hidden="true" />
      <span>{label ?? meta.label}</span>
    </span>
  );
};
