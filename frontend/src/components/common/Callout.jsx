import React from 'react';
import { Icon } from './Icon';

const ICONS = { info: 'info', warning: 'warning', danger: 'warning', success: 'check', neutral: 'info' };

export const Callout = ({ tone = 'info', title, children, icon, action, className = '' }) => (
  <div className={`res-callout res-callout--${tone} ${className}`.trim()} role={tone === 'danger' ? 'alert' : undefined}>
    <Icon name={icon || ICONS[tone]} size={18} />
    <div style={{ flex: 1, minWidth: 0 }}>
      {title && <p className="res-callout__title">{title}</p>}
      {children && <div className="res-text-sm">{children}</div>}
    </div>
    {action}
  </div>
);
