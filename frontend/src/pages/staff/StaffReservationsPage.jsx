import React from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { ReservationsConsole } from '../../components/console/ReservationsConsole';
import { useStaffScope } from '../../context/StaffScopeContext';

export const StaffReservationsPage = () => {
  const { scope, zoneId, ready } = useStaffScope();
  if (!ready) return null;

  return (
    <div className="res-page">
      <PageHeader
        title="Bookings"
        description="Everyone who has booked in your zone. Choose a booking to see the driver’s details."
      />
      <ReservationsConsole
        scopeKey={zoneId}
        defaultStatus="active"
        defaultSort={{ key: 'startTime', dir: 'asc' }}
        fetchPage={(params) => api.getStaffReservations({ ...params, ...scope })}
        perform={(r, status, reason, opts) => api.updateStaffReservationStatus(r.id, status, scope, reason, opts)}
      />
    </div>
  );
};
