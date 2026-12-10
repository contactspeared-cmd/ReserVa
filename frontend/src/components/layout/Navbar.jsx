import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../common/Logo';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';
import { Modal } from '../common/Modal';
import { NotificationBell } from './NotificationBell';
import { getStoredTheme, applyTheme } from '../../utils/theme';

const menuItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  width: '100%',
  padding: '10px 12px',
  border: 'none',
  background: 'transparent',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--color-text)',
  textAlign: 'left',
};

const themeOptionStyle = (isSelected) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  padding: '18px 12px',
  borderRadius: '12px',
  cursor: 'pointer',
  fontSize: '13px',
  fontWeight: 700,
  color: 'var(--color-text)',
  background: isSelected ? 'var(--color-primary-tint)' : 'var(--color-surface)',
  border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
});

export const Navbar = () => {
  const { user, logout, isAdmin, isStaff } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [theme, setTheme] = useState(getStoredTheme);
  const menuRef = useRef(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const navLinks = [
    { to: '/zones', label: 'Campus Zones', icon: 'map' },
    { to: '/slots', label: 'Slot Browser', icon: 'grid' },
    { to: '/reserve', label: 'Reserve', icon: 'ticket' },
    { to: '/my-reservations', label: 'My Bookings', icon: 'calendar' },
    { to: '/vehicles', label: 'My Vehicles', icon: 'car' },
  ];

  return (
    <header className="res-user-nav">
      <div className="res-user-nav__inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          <Link to="/zones" style={{ textDecoration: 'none', display: 'flex' }}>
            <Logo size="md" />
          </Link>
          <nav className="res-user-nav__links">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`res-nav-link ${isActive ? 'res-nav-link--active' : ''}`}
                >
                  <Icon name={link.icon} size={15} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isAdmin && (
            <Link to="/admin" style={{ textDecoration: 'none' }}>
              <Button variant="secondary" size="sm" icon="shield">
                Admin Portal
              </Button>
            </Link>
          )}

          {(isStaff || (isAdmin && user?.assignedZoneId)) && (
            <Link to="/staff" style={{ textDecoration: 'none' }}>
              <Button variant="secondary" size="sm" icon="users">
                Staff Portal
              </Button>
            </Link>
          )}

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <NotificationBell />
              <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title="My Account"
                onClick={() => setMenuOpen((open) => !open)}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-primary-tint)',
                  color: 'var(--color-primary)',
                  border: '1.5px solid var(--color-status-reserved-border)',
                  fontSize: '14px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {user.fullName.charAt(0)}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 8px)',
                    width: '230px',
                    background: 'var(--color-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '12px',
                    boxShadow: 'var(--shadow-lg)',
                    padding: '6px',
                    zIndex: 200,
                  }}
                >
                  <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--color-border-light)', marginBottom: '4px' }}>
                    <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--color-text)' }}>
                      {user.fullName}
                    </span>
                    <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user.email}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    style={menuItemStyle}
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/profile');
                    }}
                  >
                    <Icon name="user" size={16} />
                    <span>My Account</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    style={menuItemStyle}
                    onClick={() => {
                      setMenuOpen(false);
                      setThemeModalOpen(true);
                    }}
                  >
                    <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                    <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                  </button>

                  <div style={{ height: '1px', background: 'var(--color-border-light)', margin: '4px 0' }} />

                  <button
                    type="button"
                    role="menuitem"
                    style={{ ...menuItemStyle, color: 'var(--color-primary)' }}
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                      navigate('/login');
                    }}
                  >
                    <Icon name="logout" size={16} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <Link to="/login" style={{ textDecoration: 'none' }}>
                <Button variant="outline" size="sm">Log In</Button>
              </Link>
              <Link to="/register" style={{ textDecoration: 'none' }}>
                <Button variant="primary" size="sm">Register</Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        title="Appearance"
        subtitle="Choose how ReserVa looks on this device"
        maxWidth="sm"
        footer={
          <Button variant="primary" onClick={() => setThemeModalOpen(false)}>
            Done
          </Button>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          {[
            { id: 'light', label: 'Light', icon: 'sun' },
            { id: 'dark', label: 'Dark', icon: 'moon' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={theme === option.id}
              onClick={() => setTheme(option.id)}
              style={themeOptionStyle(theme === option.id)}
            >
              <Icon name={option.icon} size={26} />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </Modal>
    </header>
  );
};
