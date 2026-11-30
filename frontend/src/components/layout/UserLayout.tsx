import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Icon, IconName } from '../common/Icon';

export const UserLayout: React.FC = () => {
  const location = useLocation();

  const mobileTabs: { to: string; label: string; icon: IconName }[] = [
    { to: '/zones', label: 'Zones', icon: 'map' },
    { to: '/slots', label: 'Slots', icon: 'grid' },
    { to: '/reserve', label: 'Reserve', icon: 'ticket' },
    { to: '/my-reservations', label: 'Bookings', icon: 'calendar' },
    { to: '/vehicles', label: 'Vehicles', icon: 'car' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F8] pb-16 md:pb-0">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-7xl px-4">
          <p>© 2026 Western Mindanao State University · WMSU ReserVa Campus Parking</p>
          <p className="mt-1 text-[11px] text-zinc-400">
            Baliwasan, Zamboanga City, Philippines · Fighting Crimsons Identity
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (PWA / Mobile-First 390px Viewport) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex h-16 items-center justify-around border-t border-zinc-200 bg-white/95 backdrop-blur-xs px-2 shadow-lg">
        {mobileTabs.map((tab) => {
          const isActive = location.pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`flex flex-col items-center justify-center min-h-[44px] min-w-[56px] select-none ${
                isActive ? 'text-[#A6192E]' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <Icon name={tab.icon} className="h-5 w-5" />
              <span className={`text-[10px] mt-0.5 ${isActive ? 'font-black' : 'font-medium'}`}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
