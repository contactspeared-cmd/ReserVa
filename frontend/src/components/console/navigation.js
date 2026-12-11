/** Console navigation, shared by the sidebar and the command palette. */
export const ADMIN_NAV = [
  { title: 'Overview', items: [{ to: '/admin', label: 'Dashboard', icon: 'grid', exact: true }] },
  {
    title: 'Parking',
    items: [
      { to: '/admin/zones', label: 'Zones', icon: 'map' },
      { to: '/admin/slots', label: 'Slots', icon: 'car' },
      { to: '/admin/reservations', label: 'Reservations', icon: 'ticket' },
    ],
  },
  {
    title: 'People',
    items: [
      { to: '/admin/requests', label: 'Access requests', icon: 'users', countKey: 'pendingRequests' },
      { to: '/admin/vehicles', label: 'Vehicle checks', icon: 'shield', countKey: 'pendingVehicles' },
      { to: '/admin/users', label: 'Accounts', icon: 'users' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/admin/waitlist', label: 'Waitlist', icon: 'bell' },
      { to: '/admin/reports', label: 'Reports', icon: 'chart' },
      { to: '/admin/audit', label: 'Audit log', icon: 'file' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { to: '/admin/announcements', label: 'Announcements', icon: 'bell' },
      { to: '/admin/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

export const STAFF_NAV = [
  { title: 'Overview', items: [{ to: '/staff', label: 'Dashboard', icon: 'grid', exact: true }] },
  {
    title: 'My zone',
    items: [
      { to: '/staff/check-in', label: 'Check-in desk', icon: 'qr' },
      { to: '/staff/reservations', label: 'Bookings', icon: 'users' },
      { to: '/staff/slots', label: 'Slots', icon: 'car' },
      { to: '/staff/zone', label: 'Zone settings', icon: 'settings' },
    ],
  },
];

export function isNavActive(pathname, item) {
  if (item.exact) return pathname === item.to || pathname === `${item.to}/`;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}
