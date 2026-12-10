import React, { Suspense } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Navbar, USER_NAV, isUserNavActive } from './Navbar';
import { RouteFallback } from './RouteFallback';
import { Icon } from '../common/Icon';

export const UserLayout = () => {
  const location = useLocation();

  return (
    <div className="res-app-container">
      <a href="#main-content" className="res-skip-link">
        Skip to main content
      </a>
      <Navbar />

      <main id="main-content" tabIndex={-1} className="res-main-content">
        {/* Pages load on demand; keep the nav and footer on screen while they do. */}
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="res-user-footer">
        <div className="res-user-footer__inner">
          <span>© {new Date().getFullYear()} Western Mindanao State University · ReserVa campus parking</span>
          <nav className="res-user-footer__links" aria-label="Footer">
            <Link to="/help">Help and parking rules</Link>
            <Link to="/terms">Terms of use</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
        </div>
      </footer>

      <nav className="res-user-bottomnav" aria-label="Main">
        {USER_NAV.map((tab) => {
          const active = isUserNavActive(location.pathname, tab.to);
          return (
            <Link key={tab.to} to={tab.to} aria-current={active ? 'page' : undefined} className={`res-bottomnav-item ${active ? 'res-bottomnav-item--active' : ''}`}>
              <Icon name={tab.icon} size={21} />
              <span>{tab.label === 'Find parking' ? 'Find' : tab.label === 'My bookings' ? 'Bookings' : tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
