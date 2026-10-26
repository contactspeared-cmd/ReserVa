import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = (e) => {
    e.preventDefault();
    logout();
    navigate('/login');
  };

  const displayName = user?.name || 'Admin';

  return (
    <aside className="sidebar">
      {/* Brand header */}
      <div className="sidebar-brand">
        <div className="sidebar-seal">
          <img src="/wmsu-seal.png" alt="WMSU Seal" />
        </div>
        <div className="sidebar-brand-text">
          <span className="sidebar-brand-name">WMSU ReserVa</span>
          <span className="sidebar-brand-sub">Admin Dashboard</span>
        </div>
      </div>

      {/* Navigation links */}
      <nav>
        <NavLink to="/admin" end>
          <i className="fa-solid fa-chart-line" aria-hidden="true" />
          Dashboard
        </NavLink>
        <NavLink to="/admin/zones">
          <i className="fa-solid fa-map-location-dot" aria-hidden="true" />
          Zones
        </NavLink>
        <NavLink to="/admin/slots">
          <i className="fa-solid fa-square-parking" aria-hidden="true" />
          Slots
        </NavLink>
        <NavLink to="/admin/reservations">
          <i className="fa-solid fa-clipboard-list" aria-hidden="true" />
          Reservations
        </NavLink>
        <NavLink to="/admin/vehicles">
          <i className="fa-solid fa-car-side" aria-hidden="true" />
          Vehicle Verification
        </NavLink>
      </nav>

      {/* Bottom: user info + sign out */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <i className="fa-solid fa-user-shield" aria-hidden="true" />
          <div>
            <strong>{displayName}</strong>
            <small>Administrator</small>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-signout"
          onClick={handleSignOut}
        >
          <i className="fa-solid fa-right-from-bracket" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
