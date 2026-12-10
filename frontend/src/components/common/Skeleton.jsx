import React from 'react';

export const Skeleton = ({
  width = '100%',
  height = '16px',
  variant = 'rect',
  className = '',
  style = {},
}) => {
  const borderRadius = variant === 'circle' ? '50%' : variant === 'text' ? '4px' : '8px';

  return (
    <div
      className={`res-skeleton ${className}`}
      style={{
        width,
        height,
        borderRadius,
        ...style,
      }}
    />
  );
};
