import React from 'react';

/**
 * ReserVa mark: a parking "P" on WMSU crimson with a gold bay line.
 * `variant="light"` is for dark backgrounds (console sidebar).
 */
export const Logo = ({ variant = 'crimson', size = 'md', showTagline = true }) => {
  const h = { sm: 30, md: 36, lg: 46 }[size];
  const light = variant === 'light';

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg width={h} height={h} viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="9" fill={light ? '#FFFFFF' : 'var(--color-primary)'} />
        <path
          d="M14 30V10h7.2c4.3 0 7 2.4 7 6.3s-2.7 6.4-7 6.4H18.4V30H14Zm4.4-11h2.6c1.9 0 3-1 3-2.7s-1.1-2.6-3-2.6h-2.6V19Z"
          fill={light ? 'var(--color-primary-maroon)' : '#FFFFFF'}
        />
        <rect x="8" y="33" width="24" height="3" rx="1.5" fill="var(--color-gold)" />
      </svg>
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: size === 'sm' ? 19 : size === 'lg' ? 26 : 22,
            fontWeight: 700,
            letterSpacing: '-0.01em',
            color: light ? '#FFFFFF' : 'var(--color-text)',
          }}
        >
          ReserVa
        </span>
        {showTagline && (
          <span
            style={{
              marginTop: 3,
              fontSize: 11,
              fontWeight: 500,
              color: light ? 'rgba(255,255,255,0.7)' : 'var(--color-text-muted)',
            }}
          >
            WMSU campus parking
          </span>
        )}
      </span>
    </span>
  );
};
