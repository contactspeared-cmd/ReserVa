import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../common/Logo';

/** Two-panel layout for sign-in, registration and password recovery. */
export const AuthShell = ({ title, subtitle, children, footer, wide = false }) => (
  <div className="res-auth-page">
    <aside className="res-auth-page__aside" aria-hidden="true">
      <Logo variant="light" />
      <div>
        <p className="res-auth-page__aside-title">Your slot, held until you arrive.</p>
        <p className="res-auth-page__aside-copy">
          Reserve campus parking before you leave home, show your pass at the gate, and get told the moment a full zone frees up.
        </p>
      </div>
      <p className="res-auth-page__aside-meta">Western Mindanao State University · Zamboanga City</p>
    </aside>
    <main className="res-auth-page__main" id="main-content">
      <div className="res-auth-page__panel" style={wide ? { maxWidth: 480 } : undefined}>
        <div className="res-auth-page__brand">
          <Link to="/" aria-label="ReserVa home" style={{ display: 'inline-block', marginBottom: 'var(--space-6)' }}>
            <Logo />
          </Link>
          <h1 className="res-auth-page__title">{title}</h1>
          {subtitle && <p className="res-auth-page__subtitle">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="res-auth-page__footer">{footer}</div>}
      </div>
    </main>
  </div>
);
