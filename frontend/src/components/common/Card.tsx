import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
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
