import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Stat, StatGrid } from '../../components/common/Stat';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { OccupancyMeter } from '../../components/console/OccupancyMeter';
import { StaffList } from '../../components/console/StaffList';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { formatDate, formatDay, formatRelative, formatTimeRange, referenceOf } from '../../utils/format';

export const AdminDashboardPage = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['slot:updated', 'reservation:changed', 'vehicle:submitted'], load, { delay: 800 });

  if (error && !data) {
    return (
      <div className="res-page">
        <PageHeader title="Dashboard" />
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  const k = data?.kpis || {};
  const loading = !data;
  const inUse = (k.reservedSlots || 0) + (k.occupiedSlots || 0);

  return (
    <div className="res-page">
      <PageHeader
        title="Today on campus"
        description={`${formatDate(new Date(), { weekday: true })} · live parking across every zone.`}
      />

      <StatGrid>
        <Stat label="Free bays" icon="check" tone="available" value={k.availableSlots} hint={`of ${k.totalSlots ?? '—'} total`} isLoading={loading} to="/admin/slots" />
        <Stat label="In use" icon="car" tone="reserved" value={inUse} hint={`${k.occupiedSlots ?? 0} parked · ${k.reservedSlots ?? 0} held`} isLoading={loading} to="/admin/reservations" />
        <Stat label="Vehicle checks" icon="shield" tone="pending" value={k.pendingVehiclesCount} hint="waiting for review" isLoading={loading} to="/admin/vehicles" />
        <Stat label="No-shows today" icon="warning" tone="rejected" value={k.noShowsToday} hint="released automatically" isLoading={loading} />
        <Stat label="On the waitlist" icon="clock" value={k.waitingPreBookings} hint="drivers waiting for a bay" isLoading={loading} />
        <Stat label="Under maintenance" icon="settings" tone="maintenance" value={k.maintenanceSlots} hint="closed bays" isLoading={loading} />
      </StatGrid>

      <section className="res-stack" aria-labelledby="zones-heading">
        <div className="res-cluster res-cluster--between">
          <h2 id="zones-heading" className="res-section-title">Zones</h2>
          <Link to="/admin/zones" className="res-text-sm">Manage zones</Link>
        </div>
        {loading ? (
          <SkeletonRows rows={2} height={96} />
        ) : (
          <div className="res-grid-2">
            {data.zones.map((z) => (
              <Card key={z.id} title={z.name} subtitle={z.location} headerAction={<Badge status={z.status} size="sm" />}>
                <div className="res-stack res-stack--sm">
                  <p className="res-text-sm">
                    <strong className="res-nums" style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--font-size-lg)' }}>
                      {z.availableSlots}
                    </strong>{' '}
                    <span className="res-text-muted">of {z.totalSlots} bays free</span>
                  </p>
                  <OccupancyMeter
                    stats={{ total: z.totalSlots, available: z.availableSlots, reserved: z.reservedSlots, occupied: z.occupiedSlots, maintenance: z.maintenanceSlots }}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className="res-grid-2">
        <Card title="Bookings" subtitle="Reservations starting in each period">
          <dl className="res-dl">
            <div className="res-dl__row"><dt>Today</dt><dd className="res-nums">{data?.reports.dailyParkings ?? '—'}</dd></div>
            <div className="res-dl__row"><dt>Last 7 days</dt><dd className="res-nums">{data?.reports.weeklyParkings ?? '—'}</dd></div>
            <div className="res-dl__row"><dt>This month</dt><dd className="res-nums">{data?.reports.monthlyParkings ?? '—'}</dd></div>
            <div className="res-dl__row"><dt>Active right now</dt><dd className="res-nums">{k.activeReservations ?? '—'}</dd></div>
          </dl>
        </Card>

        <Card title="Parking staff" subtitle={`${k.staffCount ?? 0} on the roster`} headerAction={<Link to="/admin/users" className="res-text-sm">Accounts</Link>}>
          {loading ? <SkeletonRows rows={3} height={36} /> : <StaffList members={data.staff} showZone emptyText="No staff yet. Promote an account from Accounts." />}
        </Card>
      </div>

      <div className="res-grid-2">
        <Card title="Latest bookings" headerAction={<Link to="/admin/reservations" className="res-text-sm">All reservations</Link>}>
          {loading ? (
            <SkeletonRows rows={4} height={40} />
          ) : data.recentActivity.reservations.length === 0 ? (
            <p className="res-text-sm res-text-muted">No bookings yet.</p>
          ) : (
            <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
              {data.recentActivity.reservations.map((r) => (
                <li key={r.id} className="res-cluster res-cluster--between" style={{ flexWrap: 'nowrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <span className="res-cell-primary res-truncate">
                      {r.user?.fullName} · <span className="res-code">{r.slot?.slotNumber}</span>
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

        <Card title="Recent activity" subtitle="Changes made by staff and administrators">
          {loading ? (
            <SkeletonRows rows={4} height={40} />
          ) : data.recentActivity.auditLogs.length === 0 ? (
            <p className="res-text-sm res-text-muted">Nothing recorded yet.</p>
          ) : (
            <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
              {data.recentActivity.auditLogs.map((log) => (
                <li key={log.id}>
                  <span className="res-text-sm">{log.details}</span>
                  <span className="res-cell-secondary">{formatRelative(log.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};
