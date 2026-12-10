import React from 'react';
import { Icon } from './Icon';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  pill = false,
  icon,
  iconPosition = 'left',
  isLoading = false,
  loadingText,
  fullWidth = false,
  disabled,
  className = '',
  ...props
}) => {
  const iconOnly = icon && !children;
  const classes = [
    'res-btn',
    `res-btn--${variant}`,
    `res-btn--${size}`,
    pill ? 'res-btn--pill' : '',
    fullWidth ? 'res-btn--full' : '',
    iconOnly ? 'res-btn--icon' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 20 : 16;

  return (
    <button className={classes} disabled={disabled || isLoading} aria-busy={isLoading || undefined} {...props}>
      {isLoading ? (
        <>
          <span className="res-spinner" aria-hidden="true" />
          <span>{loadingText || children || 'Working…'}</span>
        </>
      ) : (
        <>
          {icon && iconPosition === 'left' && <Icon name={icon} size={iconSize} />}
          {children}
          {icon && iconPosition === 'right' && <Icon name={icon} size={iconSize} />}
        </>
      )}
    </button>
  );
};
