import React from 'react';
import { Icon } from './Icon';

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { id: 'upper', label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'digit', label: 'A number', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'A symbol such as ! or #', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export const passwordIssues = (p = '') => PASSWORD_RULES.filter((r) => !r.test(p)).map((r) => r.id);

/** Live checklist for the server's password rules. */
export const PasswordChecklist = ({ password = '' }) => (
  <ul className="res-checklist" aria-label="Password requirements">
    {PASSWORD_RULES.map((r) => {
      const ok = r.test(password);
      return (
        <li key={r.id} className={ok ? 'res-checklist__item--ok' : ''}>
          <Icon name={ok ? 'check' : 'close'} size={13} />
          <span>{r.label}</span>
          <span className="sr-only">{ok ? ' (met)' : ' (not met)'}</span>
        </li>
      );
    })}
  </ul>
);
