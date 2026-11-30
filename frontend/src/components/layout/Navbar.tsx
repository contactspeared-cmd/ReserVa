import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../common/Logo';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';

export const Navbar: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { to: '/zones', label: 'Campus Zones', icon: 'map' as const },
    { to: '/slots', label: 'Slot Browser', icon: 'grid' as const },
    { to: '/reserve', label: 'Reserve', icon: 'ticket' as const },
    { to: '/my-reservations', label: 'My Bookings', icon: 'calendar' as const },
    { to: '/vehicles', label: 'My Vehicles', icon: 'car' as const },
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

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Link to="/profile" style={{ textDecoration: 'none' }}>
                <button
                  type="button"
                  title="My Profile"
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
              </Link>
              <Button
                variant="ghost"
                size="sm"
                icon="logout"
                onClick={() => { logout(); navigate('/login'); }}
              >
                Sign Out
              </Button>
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
    </header>
  );
};
