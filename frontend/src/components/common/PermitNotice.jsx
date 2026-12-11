import React from 'react';
import { Callout } from './Callout';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/format';

/** The last day a permission covers; it's stored as the midnight that ends it. */
export const permitLastDay = (until) => new Date(new Date(until).getTime() - 1);

/** Tells a driver when their permission to park has ended or ends within a week. */
export function PermitNotice() {
  const { user } = useAuth();
  if (!user?.permitUntil) return null;
  const left = new Date(user.permitUntil).getTime() - Date.now();
  if (left > 7 * 86400000) return null;
  const day = formatDate(permitLastDay(user.permitUntil), { withYear: true });
  return left <= 0 ? (
    <Callout tone="danger" title="Your permission to park has ended">
      It ended on {day}. Contact the campus parking office to renew it.
    </Callout>
  ) : (
    <Callout tone="warning" title="Your permission to park ends soon">
      You can park until {day}. Contact the campus parking office to renew it.
    </Callout>
  );
}
