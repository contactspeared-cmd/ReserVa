import React, { useEffect, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Icon } from '../common/Icon';
import { useAuth } from '../../context/AuthContext';

export const AdminLayout = () => {
  const location = useLocation();
  const { user } = useAuth();
  const isStaffPortal = location.pathname.startsWith('/staff');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close the mobile drawer on every route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Lock page scroll while the drawer is open
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  return (
    <div className="res-admin-layout">
      <a href="#main-content" className="res-skip-link">
        Skip to main content
      </a>

      <Sidebar isOpen={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />

      {sidebarOpen && (
        <div
          className="res-admin-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="res-admin-body">
        <header className="res-admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <button
              type="button"
              className="res-admin-menu-btn"
              aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <Icon name="menu" size={18} />
            </button>

            <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--color-status-available)', flexShrink: 0 }} />
            <span className="res-admin-topbar__label" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {isStaffPortal ? 'Zone Operations Console · Live' : 'WMSU Campus Security Control · Live'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            <Link to="/zones" className="res-admin-topbar__link">
              <Icon name="arrow" size={14} />
              <span className="res-admin-topbar__link-text">User Portal</span>
            </Link>

            <Link to="/profile" aria-label="My profile" className="res-admin-topbar__avatar">
              {user?.fullName?.charAt(0) || 'A'}
            </Link>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="res-admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
