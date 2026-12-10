import React from 'react';
import { Badge } from '../common/Badge';
import { initialsOf } from '../../utils/format';

/** Compact roster of staff members (optionally with their zone). */
export function StaffList({ members = [], showZone = false, emptyText = 'No staff assigned yet.' }) {
  if (!members.length) return <p className="res-text-sm res-text-muted">{emptyText}</p>;
  return (
    <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
      {members.map((m) => (
        <li key={m.id} className="res-cluster" style={{ flexWrap: 'nowrap' }}>
          <span className="res-avatar" aria-hidden="true">
            {initialsOf(m.fullName)}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span className="res-cell-primary res-truncate">{m.fullName}</span>
            <span className="res-cell-secondary res-truncate">
              {showZone ? m.zones?.map((z) => z.name).join(', ') || 'No zone assigned' : m.email}
            </span>
          </div>
          <Badge status={m.status} size="sm" />
        </li>
      ))}
    </ul>
  );
}
