import React from 'react';

export const Logo = ({ variant = 'crimson', size = 'md' }) => {
  const heights = { sm: 28, md: 36, lg: 44 };
  const h = heights[size];

  const primaryColor = variant === 'light' ? '#FFFFFF' : '#A6192E';
  // The crimson variant's text follows the theme so it stays readable in dark mode.
  const textColor = variant === 'light' ? '#FFFFFF' : 'var(--color-text)';
  const brandTextColor = variant === 'light' ? '#FFFFFF' : 'var(--color-primary)';
  const accentColor = variant === 'light' ? '#FDECEE' : 'var(--color-primary-maroon)';
  // On the light variant the tile is white, so the pin switches to crimson to stay visible.
  const pinColor = variant === 'light' ? '#A6192E' : '#FFFFFF';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', textDecoration: 'none', flexShrink: 0, whiteSpace: 'nowrap' }}>
      <svg width={h} height={h} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="40" height="40" rx="10" fill={primaryColor} />
        <path
          d="M20 9C15.58 9 12 12.58 12 17C12 22.5 20 31 20 31C20 31 28 22.5 28 17C28 12.58 24.42 9 20 9ZM20 20C18.34 20 17 18.66 17 17C17 15.34 18.34 14 20 14C21.66 14 23 15.34 23 17C23 18.66 21.66 20 20 20Z"
          fill={pinColor}
        />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <span style={{ fontSize: size === 'sm' ? '14px' : size === 'lg' ? '20px' : '17px', fontWeight: 800, color: textColor, letterSpacing: '-0.3px' }}>
          WMSU <span style={{ color: brandTextColor }}>ReserVa</span>
        </span>
        <span style={{ fontSize: '9px', fontWeight: 600, color: accentColor, textTransform: 'uppercase', letterSpacing: '0.8px', marginTop: '2px' }}>
          Campus Parking
        </span>
      </div>
    </div>
  );
};
