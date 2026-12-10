import React from 'react';

export const Skeleton = ({ width = '100%', height = '16px', variant = 'rect', className = '', style = {} }) => {
  const borderRadius = variant === 'circle' ? '50%' : variant === 'text' ? '4px' : '8px';
  return <div aria-hidden="true" className={`res-skeleton ${className}`} style={{ width, height, borderRadius, ...style }} />;
};

/** A few stacked rows, used while lists load. */
export const SkeletonRows = ({ rows = 5, height = 52, gap = 8 }) => (
  <div role="status" aria-label="Loading" style={{ display: 'grid', gap }}>
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} height={`${height}px`} />
    ))}
  </div>
);
