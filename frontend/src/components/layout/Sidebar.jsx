import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../common/Logo';
import { Icon } from '../common/Icon';
import { useAuth } from '../../context/AuthContext';

export const Sidebar = ({ isOpen = false, onNavigate }) => {
  const location = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isStaffPortal = location.pathname.startsWith('/staff');

  const adminGroups = [
    {
      title: 'OVERVIEW',
      items: [
        { to: '/admin', label: 'Dashboard', icon: 'grid' },
      ],
    },
    {
      title: 'CAMPUS MANAGEMENT',
      items: [
        { to: '/admin/zones', label: 'Lots & Zones', icon: 'map' },
        { to: '/admin/slots', label: 'Slot Management', icon: 'car' },
      ],
    },
    {
      title: 'OPERATIONS',
      items: [
        { to: '/admin/vehicles', label: 'Vehicle Verification', icon: 'shield' },
        { to: '/admin/reservations', label: 'Reservations', icon: 'ticket' },
        { to: '/admin/users', label: 'User & Staff Accounts', icon: 'users' },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { to: '/zones', label: 'User Portal', icon: 'arrow' },
        { to: '/design-system', label: 'Design System', icon: 'file' },
      ],
    },
  ];

  const staffGroups = [
    {
      title: 'OVERVIEW',
      items: [
        { to: '/staff', label: 'Dashboard', icon: 'grid' },
      ],
    },
    {
      title: 'MY ZONE',
      items: [
        { to: '/staff/zone', label: 'Zone Settings', icon: 'map' },
        { to: '/staff/slots', label: 'Slot Management', icon: 'car' },
        { to: '/staff/reservations', label: 'Reservations', icon: 'ticket' },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { to: '/zones', label: 'User Portal', icon: 'arrow' },
      ],
    },
  ];

  const groups = isStaffPortal ? staffGroups : adminGroups;

  return (
    <aside className={`res-admin-sidebar ${isOpen ? 'res-admin-sidebar--open' : ''}`}>
      <div className="res-admin-sidebar__header" style={{ justifyContent: 'space-between' }}>
        <Logo variant="light" size="sm" />
        <button
          type="button"
          className="res-admin-sidebar__close"
          aria-label="Close navigation menu"
          onClick={onNavigate}
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      <nav className="res-admin-sidebar__nav">
        {groups.map((group) => (
          <div key={group.title} style={{ marginBottom: '16px' }}>
            <span style={{
              display: 'block',
              fontSize: '10px',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.8px',
              color: 'rgba(255,255,255,0.45)',
              padding: '0 8px',
              marginBottom: '4px',
            }}>
              {group.title}
            </span>
            {group.items.map((item) => {
              const isExact = ['/admin', '/staff'].includes(item.to);
              const isActive = isExact
                ? location.pathname === item.to || location.pathname === `${item.to}/`
                : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={`res-admin-nav-link ${isActive ? 'res-admin-nav-link--active' : ''}`}
                >
                  <Icon
                    name={item.icon}
                    size={16}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.08)', borderRadius: '8px', padding: '10px 12px' }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', backgroundColor: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 800, color: '#FFFFFF', flexShrink: 0 }}>
            {user?.fullName?.charAt(0) || 'A'}
          </div>
          <div style={{ overflow: 'hidden', flex: 1 }}>
            <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.fullName || 'Admin'}
            </span>
            <span style={{ display: 'block', fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
              {user?.role === 'admin' ? 'Administrator' : 'Parking Staff'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => { logout(); navigate('/login'); }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(255,255,255,0.5)', display: 'flex', padding: '4px' }}
            title="Sign out"
          >
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};
