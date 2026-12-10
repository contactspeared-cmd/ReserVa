import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Icon } from '../common/Icon';

export const UserLayout = () => {
  const location = useLocation();

  const mobileTabs = [
    { to: '/zones', label: 'Zones', icon: 'map' },
    { to: '/slots', label: 'Slots', icon: 'grid' },
    { to: '/reserve', label: 'Reserve', icon: 'ticket' },
    { to: '/my-reservations', label: 'Bookings', icon: 'calendar' },
    { to: '/vehicles', label: 'Vehicles', icon: 'car' },
  ];

  return (
    <div className="res-app-container">
      <a href="#main-content" className="res-skip-link">
        Skip to main content
      </a>
      <Navbar />

      <main id="main-content" tabIndex={-1} className="res-main-content">
        <Outlet />
      </main>

      <footer className="res-user-footer">
        <p>© 2026 Western Mindanao State University · WMSU ReserVa Campus Parking</p>
        <p className="res-user-footer__meta">
          Baliwasan, Zamboanga City, Philippines · Fighting Crimsons
        </p>
      </footer>

      <nav className="res-user-bottomnav">
        {mobileTabs.map((tab) => {
          const isActive = location.pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`res-bottomnav-item ${isActive ? 'res-bottomnav-item--active' : ''}`}
            >
              <Icon name={tab.icon} size={20} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
