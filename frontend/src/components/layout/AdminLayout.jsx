import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Icon } from '../common/Icon';

export const AdminLayout = () => {
  const location = useLocation();
  const isStaffPortal = location.pathname.startsWith('/staff');

  return (
    <div className="res-admin-layout">
      <a href="#main-content" className="res-skip-link">
        Skip to main content
      </a>
      <Sidebar />

      <div className="res-admin-body">
        <header className="res-admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--color-status-available)' }} />
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              {isStaffPortal ? 'Zone Operations Console · Live' : 'WMSU Campus Security Control · Live'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Link to="/zones" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
              <Icon name="arrow" size={14} />
              <span>User Portal</span>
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
