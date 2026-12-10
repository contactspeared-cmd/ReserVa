import React from 'react';

/** Spinner shown while a page's code is still loading. */
export const RouteFallback = () => (
  <div style={{ display: 'flex', justifyContent: 'center', padding: '20vh 0' }} role="status" aria-label="Loading page">
    <span className="res-spinner res-spinner--lg" />
  </div>
);
