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
    { to: '/reserve', label: 'Reserve Slot', icon: 'ticket' as const },
    { to: '/my-reservations', label: 'My Bookings', icon: 'calendar' as const },
    { to: '/vehicles', label: 'My Vehicles', icon: 'car' as const },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-8">
          <Link to="/zones" className="flex items-center">
            <Logo />
          </Link>

          {/* Desktop Nav Items */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition select-none ${
                    isActive
                      ? 'bg-[#FDECEE] text-[#A6192E]'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                  }`}
                >
                  <Icon name={link.icon} className="h-4 w-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link to="/admin">
              <Button variant="secondary" size="sm" icon="shield">
                Admin Portal
              </Button>
            </Link>
          )}

          <Link to="/design-system" className="hidden lg:block">
            <span className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-600">
              Design System
            </span>
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <Link to="/profile">
                <button
                  type="button"
                  title="My Profile"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FDECEE] text-xs font-extrabold text-[#A6192E] ring-1 ring-red-200 hover:ring-2 hover:ring-[#A6192E] transition"
                >
                  {user.fullName.charAt(0)}
                </button>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                icon="logout"
                className="hidden sm:inline-flex text-zinc-500 hover:text-zinc-900"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Logout
              </Button>
            </div>
          ) : (
            <Link to="/login">
              <Button variant="primary" size="sm">
                Sign In
              </Button>
            </Link>
          )}

          {/* Mobile menu button */}
          <button
            type="button"
            className="md:hidden flex h-10 w-10 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            <Icon name={mobileMenuOpen ? 'close' : 'grid'} className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-zinc-200 bg-white px-4 py-3 space-y-1 shadow-lg animate-in slide-in-from-top-2 duration-200">
          {navLinks.map((link) => {
            const isActive = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-[#FDECEE] text-[#A6192E]'
                    : 'text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <Icon name={link.icon} className="h-4 w-4" />
                <span>{link.label}</span>
              </Link>
            );
          })}
          <div className="pt-2 border-t border-zinc-100">
            <Link
              to="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <Icon name="user" className="h-4 w-4" />
              <span>User Profile</span>
            </Link>
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full text-left flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <Icon name="logout" className="h-4 w-4" />
                <span>Logout</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
