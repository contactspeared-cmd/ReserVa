import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../common/Logo';
import { useAuth } from '../../context/AuthContext';

/** Header + footer for pages anyone can read (landing, help, terms, 404). */
export const PublicShell = ({ children }) => {
  const { isAuthenticated } = useAuth();
  return (
    <div className="res-app-container">
      <a href="#main-content" className="res-skip-link">Skip to main content</a>
      <header className="res-user-nav">
        <div className="res-user-nav__inner">
          <Link to="/" aria-label="ReserVa home" style={{ textDecoration: 'none' }}>
            <Logo size="sm" />
          </Link>
          <nav className="res-cluster" aria-label="Account">
            {isAuthenticated ? (
              <Link to="/home" className="res-btn res-btn--primary res-btn--sm">Open ReserVa</Link>
            ) : (
              <>
                <Link to="/login" className="res-btn res-btn--ghost res-btn--sm">Sign in</Link>
                <Link to="/register" className="res-btn res-btn--primary res-btn--sm">Create account</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="res-main-content">{children}</main>
      <footer className="res-user-footer" style={{ paddingBottom: 'var(--space-6)' }}>
        <div className="res-user-footer__inner">
          <span>© {new Date().getFullYear()} Western Mindanao State University · ReserVa campus parking</span>
          <nav className="res-user-footer__links" aria-label="Footer">
            <Link to="/help">Help and parking rules</Link>
            <Link to="/terms">Terms of use</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};
