import React from 'react';

// The crimson page behind the Sign in / Create account card: faint parking-lot
// markings (rows of bays along the top and bottom, a dashed driving lane and a
// "P" sign). Purely decorative; the styles live in layout.css (.res-auth-backdrop).
export const AuthBackdrop = () => (
  <div className="res-auth-backdrop" aria-hidden="true">
    <span className="res-auth-backdrop__bays res-auth-backdrop__bays--top" />
    <span className="res-auth-backdrop__lane" />
    <span className="res-auth-backdrop__bays res-auth-backdrop__bays--bottom" />
    <span className="res-auth-backdrop__sign">P</span>
  </div>
);
