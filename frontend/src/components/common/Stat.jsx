import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';
import { Skeleton } from './Skeleton';

/** A single figure with a label. `tone` draws a thin status bar; `to` makes it a link. */
export const Stat = ({ label, value, hint, icon, tone, to, isLoading }) => {
  const Tag = to ? Link : 'div';
  return (
    <Tag className={`res-stat ${tone ? `res-stat--${tone}` : ''}`} {...(to ? { to } : {})}>
      <span className="res-stat__label">
        {icon && <Icon name={icon} size={14} />}
        {label}
      </span>
      {isLoading ? <Skeleton height="38px" width="60%" /> : <span className="res-stat__value">{value}</span>}
      {hint && <span className="res-stat__hint">{hint}</span>}
    </Tag>
  );
};

export const StatGrid = ({ children }) => <div className="res-stat-grid">{children}</div>;
