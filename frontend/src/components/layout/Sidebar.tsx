import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Logo } from '../common/Logo';
import { Icon, IconName } from '../common/Icon';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<{ isOpen?: boolean; onClose?: () => void }> = ({
  isOpen = true,
  onClose,
}) => {
  const location = useLocation();

  const groups: NavGroup[] = [
    {
      title: 'WORKSPACE',
      items: [
        { to: '/admin', label: 'Overview', icon: 'grid' },
        { to: '/admin/slots', label: 'Slot Management', icon: 'map' },
        { to: '/admin/zones', label: 'Lots & Zones', icon: 'car' },
      ],
    },
    {
      title: 'MANAGEMENT',
      items: [
        { to: '/admin/vehicles', label: 'Vehicle Queue', icon: 'users' },
        { to: '/admin/reservations', label: 'Reservations', icon: 'ticket' },
        { to: '/admin/users', label: 'User Accounts', icon: 'shield' },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { to: '/design-system', label: 'Design System', icon: 'file' },
        { to: '/zones', label: 'User Portal', icon: 'logout' },
      ],
    },
  ];

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-zinc-200 bg-white transition-transform duration-300 md:static md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-zinc-100 px-5">
        <Logo />
        {onClose && (
          <button
            type="button"
            className="md:hidden text-zinc-400 hover:text-zinc-600"
            onClick={onClose}
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Nav List */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        {groups.map((group) => (
          <div key={group.title}>
            <span className="block px-2 text-[10px] font-extrabold uppercase tracking-widest text-zinc-400 mb-2">
              {group.title}
            </span>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold transition select-none ${
                      isActive
                        ? 'bg-[#FDECEE] text-[#A6192E]'
                        : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                    }`}
                  >
                    <Icon
                      name={item.icon}
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#A6192E]' : 'text-zinc-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer User Info */}
      <div className="border-t border-zinc-100 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-zinc-50 p-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A6192E] text-xs font-bold text-white">
            🛡️
          </div>
          <div className="overflow-hidden">
            <span className="block truncate text-xs font-bold text-zinc-900">
              Campus Admin
            </span>
            <span className="block text-[10px] text-zinc-400">Security Office</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
