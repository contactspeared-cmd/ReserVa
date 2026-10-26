import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = (e) => {
    e.preventDefault();
    logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '1.4rem', margin: '0 0 4px', color: 'var(--primary, #b91c1c)' }}>ReserVa</h2>
        <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Admin Backoffice
        </div>
      </div>

      <nav>
        <NavLink to="/admin" end>📊 Dashboard</NavLink>
        <NavLink to="/admin/zones">📍 Zones</NavLink>
        <NavLink to="/admin/slots">🅿️ Slots</NavLink>
        <NavLink to="/admin/reservations">📋 Reservations</NavLink>
        <NavLink to="/admin/vehicles">🚘 Vehicle Verification</NavLink>
      </nav>

      <div style={{ marginTop: 'auto', paddingTop: '24px', borderTop: '1px solid #334155', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <button
          type="button"
          onClick={handleSignOut}
          style={{
            background: 'none',
            border: 'none',
            textAlign: 'left',
            font: 'inherit',
            fontSize: '0.85rem',
            color: '#94a3b8',
            cursor: 'pointer',
            padding: '8px 10px',
            borderRadius: '6px',
            transition: 'color 0.15s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = '#ffffff'; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; }}
        >
          🚪 Sign Out
        </button>
      </div>
    </aside>
  );
}
