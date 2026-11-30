import React, { useState } from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/Button';
import { Icon } from '../common/Icon';

export const AdminLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen bg-[#F7F7F8]">
      {/* Sidebar for Desktop / Mobile Drawer */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        {/* Admin Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 sm:px-6 backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="md:hidden flex h-10 w-10 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open Sidebar"
            >
              <Icon name="grid" className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-zinc-500">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              <span>Campus Security Control Active</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/zones">
              <Button variant="secondary" size="sm" icon="logout">
                Switch to Student View
              </Button>
            </Link>

            <div className="h-6 w-px bg-zinc-200" />

            <div className="flex items-center gap-2">
              <div className="text-right hidden sm:block">
                <span className="block text-xs font-bold text-zinc-900">{user?.fullName}</span>
                <span className="block text-[10px] text-zinc-400 capitalize">Administrator</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                icon="logout"
                className="text-zinc-500 hover:text-zinc-900"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Sign Out
              </Button>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
