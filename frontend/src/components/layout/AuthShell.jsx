import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../common/Logo';

/**
 * Light parking-lot illustrations behind the auth card: rows of bays along the
 * top and bottom and a dashed driving lane.
 * Purely decorative.
 */
const AuthBackdrop = () => (
  <div className="res-auth-page__backdrop" aria-hidden="true">
    <span className="res-auth-page__bays res-auth-page__bays--top" />
    <span className="res-auth-page__lane" />
    <span className="res-auth-page__bays res-auth-page__bays--bottom" />
  </div>
);

/** Centered card layout for sign-in, registration and password recovery. */
export const AuthShell = ({ title, subtitle, children, footer, wide = false }) => (
  <div className="res-auth-page">
    <AuthBackdrop />
    <main className="res-auth-page__main" id="main-content">
      <div className={`res-auth-page__panel ${wide ? 'res-auth-page__panel--wide' : ''}`.trim()}>
        <div className="res-auth-page__brand">
          <Link to="/" aria-label="ReserVa home" className="res-auth-page__home">
            <Logo />
          </Link>
          <h1 className="res-auth-page__title">{title}</h1>
          {subtitle && <p className="res-auth-page__subtitle">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="res-auth-page__footer">{footer}</div>}
      </div>
      <p className="res-auth-page__meta">Western Mindanao State University · Zamboanga City</p>
    </main>
  </div>
);
