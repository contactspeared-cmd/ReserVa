import React from 'react';

export type IconName =
  | 'grid'
  | 'map'
  | 'ticket'
  | 'users'
  | 'car'
  | 'shield'
  | 'wallet'
  | 'chart'
  | 'calendar'
  | 'bell'
  | 'settings'
  | 'logout'
  | 'search'
  | 'chevron'
  | 'chevronDown'
  | 'arrow'
  | 'plus'
  | 'check'
  | 'clock'
  | 'close'
  | 'download'
  | 'scan'
  | 'phone'
  | 'sun'
  | 'file'
  | 'warning'
  | 'filter'
  | 'edit'
  | 'trash'
  | 'eye'
  | 'user'
  | 'motorcycle'
  | 'pwd';

interface IconProps {
  name: IconName;
  className?: string;
  size?: number | string;
}

export const Icon: React.FC<IconProps> = ({ name, className = '', size = 20 }) => {
  const paths: Record<IconName, React.ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    map: (
      <>
        <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" />
        <path d="M9 3v15M15 6v15" />
      </>
    ),
    ticket: (
      <>
        <path d="M3 8V5h18v3a4 4 0 0 0 0 8v3H3v-3a4 4 0 0 0 0-8Z" />
        <path d="M15 6v3m0 3v2m0 3v1" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M3 21v-3a6 6 0 0 1 12 0v3m1-17a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2" />
      </>
    ),
    car: (
      <>
        <path d="m5 6-2 7v6h3v-3h12v3h3v-6l-2-7ZM3 12h18M7 6l1-3h8l1 3" />
        <path d="M6 14h2m8 0h2" />
      </>
    ),
    shield: (
      <>
        <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 8V4l14-2v3m4 7h-6v5h6m-3-3h.01" />
      </>
    ),
    chart: (
      <>
        <path d="M3 3v18h18M7 16v-5m5 5V6m5 10V9" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 2v6m10-6v6M3 11h18m-13 4h2m4 0h2" />
      </>
    ),
    bell: (
      <>
        <path d="M5 17h14l-2-4V9a5 5 0 0 0-10 0v4Zm5 3h4" />
      </>
    ),
    settings: (
      <>
        <path d="m9 3-1 3-3 1 1 4-2 2 2 4 3-1 3 3 3-3 3 1 2-4-2-2 1-4-3-1-1-3Z" />
        <circle cx="12" cy="11" r="3" />
      </>
    ),
    logout: (
      <>
        <path d="M10 3H4v18h6m4-15 6 6-6 6m-7-6h13" />
      </>
    ),
    search: (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 6 6" />
      </>
    ),
    chevron: <path d="m9 5 7 7-7 7" />,
    chevronDown: <path d="m6 9 6 6 6-6" />,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    plus: <path d="M12 4v16M4 12h16" />,
    check: <path d="m5 12 4 4L19 6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
      </>
    ),
    scan: (
      <>
        <path d="M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M2 12h20" />
        <path d="M8 7v3m4-3v3m4-3v3M8 15v3m4-3v3m4-3v3" />
      </>
    ),
    phone: (
      <>
        <rect x="6" y="2" width="12" height="20" rx="3" />
        <path d="M10 18h4" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H5v20h14V7Zm0 0v6h5M8 13h8m-8 4h6" />
      </>
    ),
    warning: (
      <>
        <path d="m12 3 10 18H2Z" />
        <path d="M12 9v5m0 3v1" />
      </>
    ),
    filter: (
      <>
        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
      </>
    ),
    edit: (
      <>
        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
      </>
    ),
    trash: (
      <>
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </>
    ),
    eye: (
      <>
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    user: (
      <>
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
    motorcycle: (
      <>
        <circle cx="5" cy="16" r="3" />
        <circle cx="19" cy="16" r="3" />
        <path d="M12 17h4l3-7H8l-2 4h6" />
        <path d="M12 6h2l2 4" />
      </>
    ),
    pwd: (
      <>
        <circle cx="10" cy="4" r="2" />
        <path d="m7 8 3 2 2 6 5 1" />
        <path d="M13 14a4 4 0 1 1-4-4" />
      </>
    ),
  };

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'inline-block', flexShrink: 0 }}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
};
