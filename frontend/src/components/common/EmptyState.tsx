import React from 'react';
import { Icon, IconName } from './Icon';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'car',
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div className={`res-empty-state ${className}`}>
      <div className="res-empty-state__icon">
        <Icon name={icon} size={40} />
      </div>
      <h3 className="res-empty-state__title">{title}</h3>
      {description && <p className="res-empty-state__desc">{description}</p>}
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
