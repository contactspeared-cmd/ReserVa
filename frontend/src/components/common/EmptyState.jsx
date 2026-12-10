import React from 'react';
import { Icon } from './Icon';
import { Button } from './Button';

/**
 * Empty / error / loading block. Explain what's missing and offer the next action.
 * `variant`: 'empty' (default) | 'error'.
 */
export const EmptyState = ({
  icon = 'car',
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  variant = 'empty',
  bordered = false,
  className = '',
  children,
}) => (
  <div
    className={`res-state ${variant === 'error' ? 'res-state--error' : ''} ${bordered ? 'res-state--bordered' : ''} ${className}`.trim()}
    role={variant === 'error' ? 'alert' : undefined}
  >
    <div className="res-state__icon">
      <Icon name={variant === 'error' ? 'warning' : icon} size={24} />
    </div>
    {title && <h3 className="res-state__title">{title}</h3>}
    {description && <p className="res-state__desc">{description}</p>}
    {children}
    {(actionLabel || secondaryLabel) && (
      <div className="res-state__actions">
        {actionLabel && onAction && (
          <Button variant={variant === 'error' ? 'outline' : 'primary'} size="sm" icon={variant === 'error' ? 'refresh' : undefined} onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryLabel && onSecondary && (
          <Button variant="ghost" size="sm" onClick={onSecondary}>
            {secondaryLabel}
          </Button>
        )}
      </div>
    )}
  </div>
);

/** Shorthand for a failed load with a retry button. */
export const ErrorState = ({ title = 'Couldn’t load this page', message, onRetry, bordered = true }) => (
  <EmptyState
    variant="error"
    bordered={bordered}
    title={title}
    description={message || 'Check your connection and try again.'}
    actionLabel={onRetry ? 'Try again' : undefined}
    onAction={onRetry}
  />
);
