import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../common/Logo';
import { Icon } from '../common/Icon';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_NAV, STAFF_NAV, isNavActive } from '../console/navigation';
import { initialsOf, ROLE_LABEL } from '../../utils/format';

export const Sidebar = ({ isOpen = false, onNavigate, counts = {} }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, isAdmin } = useAuth();
  const isStaffPortal = location.pathname.startsWith('/staff');
  const groups = isStaffPortal ? STAFF_NAV : ADMIN_NAV;

  return (
    <aside className={`res-admin-sidebar ${isOpen ? 'res-admin-sidebar--open' : ''}`} aria-label="Console navigation">
      <div className="res-admin-sidebar__header">
        <Link to={isStaffPortal ? '/staff' : '/admin'} onClick={onNavigate} style={{ textDecoration: 'none' }} aria-label="Console home">
          <Logo variant="light" size="sm" />
        </Link>
        <button type="button" className="res-admin-sidebar__close" aria-label="Close navigation menu" onClick={onNavigate}>
          <Icon name="close" size={16} />
        </button>
      </div>

      <p className="res-admin-sidebar__portal">
        <strong>{isStaffPortal ? 'Staff desk' : 'Administration'}</strong>
      </p>

      <nav className="res-admin-sidebar__nav">
        {groups.map((group) => (
          <div key={group.title}>
            <span className="res-admin-nav-group__title">{group.title}</span>
            {group.items.map((item) => {
              const active = isNavActive(location.pathname, item);
              const count = item.countKey ? counts[item.countKey] : 0;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={`res-admin-nav-link ${active ? 'res-admin-nav-link--active' : ''}`}
                >
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {count > 0 && (
                    <span className="res-admin-nav-link__count" aria-label={`${count} waiting`}>
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}

        <div>
          <span className="res-admin-nav-group__title">Switch</span>
          {isAdmin && (
            <Link
              to={isStaffPortal ? '/admin' : '/staff'}
              onClick={onNavigate}
              className="res-admin-nav-link"
            >
              <Icon name={isStaffPortal ? 'shield' : 'qr'} size={17} />
              <span>{isStaffPortal ? 'Administration' : 'Staff desk'}</span>
            </Link>
          )}
          <Link to="/home" onClick={onNavigate} className="res-admin-nav-link">
            <Icon name="home" size={17} />
            <span>Driver view</span>
          </Link>
          {import.meta.env.DEV && isAdmin && (
            <Link to="/design-system" onClick={onNavigate} className="res-admin-nav-link">
              <Icon name="file" size={17} />
              <span>Design system (dev)</span>
            </Link>
          )}
        </div>
      </nav>

      <div className="res-admin-sidebar__footer">
        <div className="res-admin-sidebar__user">
          <span className="res-admin-sidebar__user-initial" aria-hidden="true">
            {initialsOf(user?.fullName)}
          </span>
          <Link to={isStaffPortal ? '/staff/profile' : '/admin/profile'} onClick={onNavigate} style={{ minWidth: 0, color: 'inherit', textDecoration: 'none' }}>
            <span className="res-admin-sidebar__user-name">{user?.fullName}</span>
            <span className="res-admin-sidebar__user-role">{ROLE_LABEL[user?.role] || 'Member'}</span>
          </Link>
          <button
            type="button"
            className="res-admin-sidebar__icon-btn"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            aria-label="Sign out"
            title="Sign out"
          >
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};
