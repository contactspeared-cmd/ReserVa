import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useToast } from '../../context/ToastContext';
import { NotificationBell } from './NotificationBell';
import { Icon } from '../common/Icon';
import { useAuth } from '../../context/AuthContext';
import { StaffScopeProvider, useStaffScope } from '../../context/StaffScopeContext';
import { CommandPalette, usePaletteShortcut } from '../console/CommandPalette';
import { ADMIN_NAV, STAFF_NAV } from '../console/navigation';
import { api } from '../../services/api';
import { getStoredTheme, applyTheme } from '../../utils/theme';

function ZonePicker() {
  const { isAdmin, zones, zoneId, setZoneId } = useStaffScope();
  if (zones.length < (isAdmin ? 1 : 2)) return null;
  return (
    <label className="res-cluster" style={{ flexWrap: 'nowrap', gap: 6 }}>
      <span className="res-text-xs res-text-muted res-admin-topbar__label">Zone</span>
      <span className="res-field">
        <select
          className="res-select-field"
          style={{ minHeight: 36, width: 'auto', maxWidth: 'min(200px, 28vw)' }}
          value={zoneId || ''}
          onChange={(e) => setZoneId(Number(e.target.value))}
          aria-label="Zone you are operating"
        >
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
        <span className="res-field__icon res-field__icon--right">
          <Icon name="chevronDown" size={14} />
        </span>
      </span>
    </label>
  );
}

function ConsoleShell() {
  const location = useLocation();
  const { socket, socketConnected, isAdmin } = useAuth();
  const toast = useToast();
  const isStaffPortal = location.pathname.startsWith('/staff');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [counts, setCounts] = useState({});
  const [theme, setTheme] = useState(getStoredTheme);
  usePaletteShortcut(setPaletteOpen);

  useEffect(() => setSidebarOpen(false), [location.pathname]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChange = ({ action, reservation }) => {
      if (action === 'created') toast.info(`New booking${reservation?.slotNumber ? `: slot ${reservation.slotNumber}` : ''}`);
    };
    socket.on('reservation:changed', onChange);
    return () => socket.off('reservation:changed', onChange);
  }, [socket, toast]);

  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  // Sidebar badges: requests and vehicles waiting for review.
  const loadCounts = useCallback(() => {
    if (!isAdmin) return;
    api
      .getAdminVehicles({ status: 'pending', pageSize: 1 })
      .then((res) => setCounts((c) => ({ ...c, pendingVehicles: res.counts?.pending ?? res.pagination?.total ?? 0 })))
      .catch(() => {});
    api
      .getAccessRequests({ status: 'pending', pageSize: 1 })
      .then((res) => setCounts((c) => ({ ...c, pendingRequests: res.counts?.pending || 0 })))
      .catch(() => {});
  }, [isAdmin]);
  useEffect(() => {
    loadCounts();
  }, [loadCounts, location.pathname]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  const commands = useMemo(() => {
    const nav = (isStaffPortal ? STAFF_NAV : ADMIN_NAV).flatMap((g) =>
      g.items.map((i) => ({ id: i.to, label: i.label, icon: i.icon, to: i.to, hint: g.title }))
    );
    const other = isAdmin
      ? (isStaffPortal ? ADMIN_NAV : STAFF_NAV).flatMap((g) =>
          g.items.map((i) => ({
            id: `x-${i.to}`,
            label: `${i.label}`,
            icon: i.icon,
            to: i.to,
            hint: isStaffPortal ? 'Administration' : 'Staff desk',
          }))
        )
      : [];
    return [
      ...nav,
      ...other,
      { id: 'driver', label: 'Driver view', icon: 'home', to: '/home', hint: 'Switch' },
      { id: 'theme', label: theme === 'dark' ? 'Use light theme' : 'Use dark theme', icon: theme === 'dark' ? 'sun' : 'moon', run: toggleTheme },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaffPortal, isAdmin, theme]);

  return (
    <div className="res-admin-layout">
      <a href="#main-content" className="res-skip-link">
        Skip to main content
      </a>

      <Sidebar isOpen={sidebarOpen} onNavigate={() => setSidebarOpen(false)} counts={counts} />
      {sidebarOpen && <div className="res-admin-sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}

      <div className="res-admin-body">
        <header className="res-admin-topbar">
          <div className="res-admin-topbar__left">
            <button
              type="button"
              className="res-admin-menu-btn"
              aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <Icon name="menu" size={18} />
            </button>
            <button type="button" className="res-admin-topbar__search" onClick={() => setPaletteOpen(true)} aria-label="Go to a page (Ctrl+K)">
              <Icon name="search" size={15} />
              <span className="res-admin-topbar__search-text">Go to…</span>
              <kbd className="res-kbd">Ctrl K</kbd>
            </button>
          </div>

          <div className="res-admin-topbar__right">
            {isStaffPortal && <ZonePicker />}
            <span className={`res-live-dot ${socketConnected ? 'res-live-dot--on' : ''}`} title={socketConnected ? 'Receiving live updates' : 'Reconnecting…'}>
              <span className="res-admin-topbar__label">{socketConnected ? 'Live' : 'Offline'}</span>
            </span>
            <NotificationBell />
            <button type="button" className="res-btn res-btn--ghost res-btn--sm res-btn--icon" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="res-admin-main">
          <Outlet context={{ refreshCounts: loadCounts }} />
        </main>
      </div>

      <CommandPalette commands={commands} open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

export const AdminLayout = () => (
  <StaffScopeProvider>
    <ConsoleShell />
  </StaffScopeProvider>
);
