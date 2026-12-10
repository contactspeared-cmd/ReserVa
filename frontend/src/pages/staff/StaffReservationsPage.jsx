import React from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { ReservationsConsole } from '../../components/console/ReservationsConsole';
import { useStaffScope } from '../../context/StaffScopeContext';
import { toCampusDateString } from '../../utils/format';

export const StaffReservationsPage = () => {
  const { scope, zoneId, ready } = useStaffScope();
  if (!ready) return null;

  return (
    <div className="res-page">
      <PageHeader
        title="Reservations"
        description="Bookings in your zone. Today's are shown first; clear the date to see everything."
      />
      <ReservationsConsole
        scopeKey={zoneId}
        defaultDate={toCampusDateString()}
        fetchPage={(params) => api.getStaffReservations({ ...params, ...scope })}
        perform={(r, status, reason, opts) => api.updateStaffReservationStatus(r.id, status, scope, reason, opts)}
      />
    </div>
  );
};
