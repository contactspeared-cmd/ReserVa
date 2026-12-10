import React from 'react';

export const Card = ({
  title,
  subtitle,
  headerAction,
  interactive = false,
  children,
  className = '',
  ...props
}) => {
  const classes = [
    'res-card',
    interactive ? 'res-card--interactive' : '',
    className
  ].filter(Boolean).join(' ');

  return (
    <div className={classes} {...props}>
      {(title || subtitle || headerAction) && (
        <div className="res-card__header">
          <div>
            {title && <h3 className="res-card__title">{title}</h3>}
            {subtitle && <p className="res-helper-text" style={{ marginTop: '2px' }}>{subtitle}</p>}
          </div>
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}
      {children}
    </div>
  );
};
