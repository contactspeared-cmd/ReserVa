import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ParkwiseSidebar({ role = 'student' }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = role === 'admin';

  const handleSignOut = (e) => {
    e.preventDefault();
    logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <Link to={isAdmin ? '/admin' : '/slots'} className="brand">
        <span className="brand-mark">R</span> ReserVa
      </Link>
      <nav className="side-nav">
        {isAdmin ? (
          <>
            <NavLink to="/admin" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-house" style={{ marginRight: '8px' }}></i> Dashboard
            </NavLink>
            <NavLink to="/admin/reports" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-chart-column" style={{ marginRight: '8px' }}></i> Reports & Stats
            </NavLink>
            <NavLink to="/admin/vehicles" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-clipboard-check" style={{ marginRight: '8px' }}></i> Vehicle Verification
            </NavLink>
            <NavLink to="/admin/disputes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-shield-halved" style={{ marginRight: '8px' }}></i> User Disputes
            </NavLink>
          </>
        ) : (
          <>
            <NavLink to="/slots" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-square-parking" style={{ marginRight: '8px' }}></i> Find Parking
            </NavLink>
            <NavLink to="/vehicles" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-car" style={{ marginRight: '8px' }}></i> My Vehicles
            </NavLink>
            <NavLink to="/vehicles/add" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-plus" style={{ marginRight: '8px' }}></i> Add Vehicle
            </NavLink>
            <NavLink to="/disputes" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <i className="fa-solid fa-scale-balanced" style={{ marginRight: '8px' }}></i> Disputes & Help
            </NavLink>
          </>
        )}
      </nav>
      <div className="sidebar-bottom">
        <div className={`user-avatar ${isAdmin ? 'admin-avatar' : ''}`}>
          {isAdmin ? 'A' : 'S'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong>{isAdmin ? 'Admin' : 'Student'}</strong>
          <small>{isAdmin ? 'Administrator' : 'Campus User'}</small>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          title="Sign Out"
          style={{
            background: 'none',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            fontSize: '14px',
            padding: '4px'
          }}
        >
          🚪
        </button>
      </div>
    </aside>
  );
}
