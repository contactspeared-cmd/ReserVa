import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

/** Page title block: h1, one-line description, optional back link and actions. */
export const PageHeader = ({ title, description, actions, backTo, backLabel = 'Back' }) => (
  <header className="res-page-header">
    <div>
      {backTo && (
        <Link to={backTo} className="res-page-header__back">
          <Icon name="chevronLeft" size={14} />
          {backLabel}
        </Link>
      )}
      <h1 className="res-page-header__title">{title}</h1>
      {description && <p className="res-page-header__desc">{description}</p>}
    </div>
    {actions && <div className="res-page-header__actions">{actions}</div>}
  </header>
);
