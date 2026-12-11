import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../common/Logo';
import { Icon } from '../common/Icon';
import { NotificationBell } from './NotificationBell';
import { getStoredTheme, applyTheme } from '../../utils/theme';
import { initialsOf, ROLE_LABEL } from '../../utils/format';

export const USER_NAV = [
  { to: '/home', label: 'Home', icon: 'home' },
  { to: '/zones', label: 'Find Parking', icon: 'map' },
  { to: '/reserve', label: 'Reserve', icon: 'plus' },
  { to: '/my-reservations', label: 'My Bookings', icon: 'ticket' },
  { to: '/vehicles', label: 'Vehicles', icon: 'car' },
];

export const isUserNavActive = (pathname, to) => pathname === to || pathname.startsWith(`${to}/`);

function UserMenu() {
  const { user, logout, isAdmin, isStaff } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(getStoredTheme);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="res-avatar" aria-label="Account menu" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}>
        {initialsOf(user?.fullName)}
      </button>
      {open && (
        <div className="res-menu" role="menu">
          <div className="res-menu__header">
            <p className="res-cell-primary res-truncate">{user?.fullName}</p>
            <p className="res-cell-secondary res-truncate">{user?.email}</p>
          </div>
          <Link role="menuitem" to="/profile" className="res-menu__item"><Icon name="user" size={16} />Profile and password</Link>
          <Link role="menuitem" to="/notifications" className="res-menu__item"><Icon name="bell" size={16} />Notifications</Link>
          <button role="menuitem" type="button" className="res-menu__item" onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
          <Link role="menuitem" to="/help" className="res-menu__item"><Icon name="help" size={16} />Help and parking rules</Link>
          {(isAdmin || isStaff) && (
            <>
              <div className="res-menu__sep" />
              {isStaff && <Link role="menuitem" to="/staff" className="res-menu__item"><Icon name="qr" size={16} />Staff desk</Link>}
              {isAdmin && <Link role="menuitem" to="/admin" className="res-menu__item"><Icon name="shield" size={16} />Administration</Link>}
            </>
          )}
          <div className="res-menu__sep" />
          <button
            role="menuitem"
            type="button"
            className="res-menu__item res-menu__item--danger"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <Icon name="logout" size={16} />
            Sign out
          </button>
          <p className="res-cell-secondary" style={{ padding: '4px 12px 2px' }}>Signed in as {ROLE_LABEL[user?.role]?.toLowerCase()}</p>
        </div>
      )}
    </div>
  );
}

export const Navbar = () => {
  const location = useLocation();
  return (
    <header className="res-user-nav">
      <div className="res-user-nav__inner">
        <Link to="/home" aria-label="ReserVa home" style={{ textDecoration: 'none' }}>
          <Logo size="sm" />
        </Link>
        <nav className="res-user-nav__links" aria-label="Main">
          {USER_NAV.map((item) => {
            const active = isUserNavActive(location.pathname, item.to);
            return (
              <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={`res-nav-link ${active ? 'res-nav-link--active' : ''}`}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="res-user-nav__right">
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
};
