import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useStaffScope } from '../../context/StaffScopeContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Stat, StatGrid } from '../../components/common/Stat';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Callout } from '../../components/common/Callout';
import { ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { StaffList } from '../../components/console/StaffList';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { formatDay, formatTimeRange, referenceOf } from '../../utils/format';

export const StaffDashboardPage = () => {
  const { scope, zoneId, ready } = useStaffScope();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!ready) return;
    try {
      setError(null);
      setData(await api.getStaffDashboard(scope));
    } catch (err) {
      setError(err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zoneId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);
  useLiveRefresh(['slot:updated', 'reservation:changed'], load, { delay: 600 });

  if (error && !data) {
    return (
      <div className="res-page">
        <PageHeader title="Staff desk" />
        {error.code === 'NO_ZONE_ASSIGNED' ? (
          <Callout tone="warning" title="No zone assigned">
            {error.message}
          </Callout>
        ) : (
          <ErrorState message={error.message} onRetry={load} />
        )}
      </div>
    );
  }

  const zone = data?.zone;
  const s = data?.slotStats || {};
  const k = data?.kpis || {};
  const loading = !data;

  return (
    <div className="res-page">
      <PageHeader
        title={zone ? zone.name : 'Staff desk'}
        description={zone ? `${zone.location} · open ${zone.operatingHours}` : undefined}
        actions={
          zone && (
            <>
              <Badge status={zone.status} />
              <Link to="/staff/check-in" className="res-btn res-btn--primary">Open check-in desk</Link>
            </>
          )
        }
      />

      {zone?.status === 'closed' && (
        <Callout tone="warning" title="This zone is closed to new bookings" action={<Link to="/staff/zone" className="res-text-sm">Zone settings</Link>}>
          Drivers can’t reserve here until you reopen it. Existing bookings still need checking in and out.
        </Callout>
      )}

      <StatGrid>
        <Stat label="Arriving today" icon="clock" tone="reserved" value={k.pendingArrivals} hint="booked, not checked in yet" isLoading={loading} to="/staff/reservations" />
        <Stat label="Parked now" icon="car" tone="occupied" value={s.occupied} isLoading={loading} />
        <Stat label="Free bays" icon="check" tone="available" value={s.available} hint={`of ${s.total ?? '—'}`} isLoading={loading} to="/staff/slots" />
        <Stat label="No-shows today" icon="warning" tone="rejected" value={k.noShowsToday} isLoading={loading} />
        <Stat label="Under maintenance" icon="settings" tone="maintenance" value={s.maintenance} isLoading={loading} to="/staff/slots" />
      </StatGrid>

      <Card title="Bays right now">
        {loading ? <SkeletonRows rows={1} height={40} /> : <OccupancyMeter stats={s} />}
      </Card>

      <div className="res-grid-2">
        <Card title="Latest bookings" headerAction={<Link to="/staff/reservations" className="res-text-sm">All reservations</Link>}>
          {loading ? (
            <SkeletonRows rows={4} height={40} />
          ) : data.recentReservations.length === 0 ? (
            <p className="res-text-sm res-text-muted">No bookings in this zone yet.</p>
          ) : (
            <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
              {data.recentReservations.map((r) => (
                <li key={r.id} className="res-cluster res-cluster--between" style={{ flexWrap: 'nowrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <span className="res-cell-primary res-truncate">
                      <span className="res-code">{r.slot?.slotNumber}</span> · {r.vehicle?.plateNumber} · {r.user?.fullName}
                    </span>
                    <span className="res-cell-secondary">
                      {referenceOf(r)} · {formatDay(r.startTime)} {formatTimeRange(r.startTime, r.endTime)}
                    </span>
                  </div>
                  <Badge status={r.status} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Team on this zone">
          {loading ? <SkeletonRows rows={2} height={36} /> : <StaffList members={data.staffMembers} />}
        </Card>
      </div>
    </div>
  );
};
