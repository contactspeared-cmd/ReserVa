import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminApi } from '../services/api';

export default function Sidebar({ isOpen = false, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [pendingCounts, setPendingCounts] = useState({ vehicles: 0, disputes: 0 });

  // Close mobile sidebar on route change
  useEffect(() => {
    if (onClose) onClose();
  }, [location.pathname, onClose]);

  useEffect(() => {
    let isMounted = true;
    async function loadBadges() {
      try {
        const [statsRes, dispRes] = await Promise.allSettled([
          adminApi.getStats(),
          adminApi.getAllDisputes()
        ]);
        if (!isMounted) return;
        const pendingVeh = statsRes.status === 'fulfilled' ? (statsRes.value?.vehicleStats?.pending || 0) : 0;
        const pendingDisp = dispRes.status === 'fulfilled' ? (dispRes.value?.disputes?.filter(d => d.status === 'pending')?.length || 0) : 0;
        setPendingCounts({ vehicles: pendingVeh, disputes: pendingDisp });
      } catch {
        // silent fallback
      }
    }
    loadBadges();
    const interval = setInterval(loadBadges, 12000);
    return () => { isMounted = false; clearInterval(interval); };
  }, []);

  const handleSignOut = (e) => {
    e.preventDefault();
    logout();
    navigate('/login');
  };

  const displayName = user?.name || 'Admin';

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      {/* Brand header */}
      <div className="sidebar-brand">
        <div className="sidebar-seal">
          <img src="/wmsu-seal.png" alt="WMSU Seal" />
        </div>
        <div className="sidebar-brand-text">
          <div className="sidebar-brand-row">
            <span className="sidebar-brand-name">WMSU ReserVa</span>
            <span className="sidebar-live-dot" title="System Operational" />
          </div>
          <span className="sidebar-brand-sub">Admin Backoffice</span>
        </div>
        {isOpen && (
          <button type="button" className="sidebar-close-btn" onClick={onClose} aria-label="Close menu">
            <i className="fa-solid fa-xmark" />
          </button>
        )}
      </div>

      {/* Navigation links grouped */}
      <nav className="sidebar-nav">
        <div className="sidebar-group-label">OVERVIEW</div>
        <NavLink to="/admin" end>
          <i className="fa-solid fa-chart-pie" aria-hidden="true" />
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/admin/reports">
          <i className="fa-solid fa-chart-column" aria-hidden="true" />
          <span>Reports & Analytics</span>
        </NavLink>

        <div className="sidebar-group-label">MANAGEMENT</div>
        <NavLink to="/admin/zones">
          <i className="fa-solid fa-map-location-dot" aria-hidden="true" />
          <span>Parking Zones</span>
        </NavLink>
        <NavLink to="/admin/slots">
          <i className="fa-solid fa-square-parking" aria-hidden="true" />
          <span>Parking Slots</span>
        </NavLink>
        <NavLink to="/admin/reservations">
          <i className="fa-solid fa-clipboard-list" aria-hidden="true" />
          <span>Reservations</span>
        </NavLink>
        <NavLink to="/admin/vehicles">
          <i className="fa-solid fa-car-side" aria-hidden="true" />
          <span>Vehicles</span>
          {pendingCounts.vehicles > 0 && (
            <span className="sidebar-badge">{pendingCounts.vehicles}</span>
          )}
        </NavLink>

        <div className="sidebar-group-label">USER APPEALS</div>
        <NavLink to="/admin/disputes">
          <i className="fa-solid fa-shield-halved" aria-hidden="true" />
          <span>Disputes & Tickets</span>
          {pendingCounts.disputes > 0 && (
            <span className="sidebar-badge badge-warning">{pendingCounts.disputes}</span>
          )}
        </NavLink>
      </nav>

      {/* Bottom: user profile card + sign out */}
      <div className="sidebar-footer">
        <div className="sidebar-user-card">
          <div className="sidebar-avatar">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="sidebar-user-info">
            <strong title={displayName}>{displayName}</strong>
            <small>Administrator</small>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-signout"
          onClick={handleSignOut}
        >
          <i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
