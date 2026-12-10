import React from 'react';

export const Card = ({ title, subtitle, headerAction, interactive = false, flush = false, children, className = '', as: Tag = 'div', ...props }) => {
  const classes = ['res-card', interactive ? 'res-card--interactive' : '', flush ? 'res-card--flush' : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} {...props}>
      {(title || subtitle || headerAction) && (
        <div className="res-card__header">
          <div>
            {title && <h3 className="res-card__title">{title}</h3>}
            {subtitle && <p className="res-card__subtitle">{subtitle}</p>}
          </div>
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
};
