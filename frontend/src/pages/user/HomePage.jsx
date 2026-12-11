import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { ACTIVE_RESERVATION_STATUSES } from '../../constants/status';
import { useAuth } from '../../context/AuthContext';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Callout } from '../../components/common/Callout';
import { PermitNotice } from '../../components/common/PermitNotice';
import { Modal } from '../../components/common/Modal';
import { OccupancyDonutChart } from '../../components/common/Charts';
import { ZoneMapPreview } from '../../components/common/ZoneMapPreview';
import { ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { formatCountdown, formatDay, formatTimeRange, formatRelative, referenceOf } from '../../utils/format';
import { formatTimeLabel, parseOperatingHours } from '../../utils/operatingHours';
import { zoneAvailabilityStatus } from './ParkingZonesPage';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export const HomePage = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [zonePreview, setZonePreview] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [res, vehicles, zones, wait, notes] = await Promise.all([
        api.getMyReservations(),
        api.getMyVehicles(),
        api.getZones(),
        api.getMyPreBookings().catch(() => ({ preBookings: [] })),
        api.getNotifications({ pageSize: 3 }).catch(() => ({ notifications: [] })),
      ]);
      const reservations = res.reservations || [];
      setData({
        active: reservations.find((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status)) || null,
        lastDone: reservations.find((r) => !ACTIVE_RESERVATION_STATUSES.includes(r.status)) || null,
        vehicles: vehicles.vehicles || [],
        zones: zones.zones || [],
        offers: (wait.preBookings || []).filter((p) => p.status === 'notified'),
        waiting: (wait.preBookings || []).filter((p) => p.status === 'waiting'),
        notifications: notes.notifications || [],
      });
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['reservation:changed', 'slot:updated', 'notification:new'], load, { delay: 700 });

  const firstName = user?.firstName || user?.fullName?.split(' ')[0] || 'there';

  if (error && !data) {
    return (
      <div className="res-page">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }

  const rejected = data?.vehicles.filter((v) => v.verificationStatus === 'rejected') || [];
  const pending = data?.vehicles.filter((v) => v.verificationStatus === 'pending') || [];
  const hasVerified = data?.vehicles.some((v) => v.verificationStatus === 'verified');
  const a = data?.active;

  return (
    <div className="res-page">
      <header>
        <h1 className="res-page-header__title">
          {greeting()}, {firstName}
        </h1>
        <p className="res-page-header__desc">
          {a ? 'Here’s your booking for today.' : 'Where are you parking?'}
        </p>
      </header>

      <PermitNotice />

      {!data ? (
        <SkeletonRows rows={3} height={110} />
      ) : (
        <>
          {data.offers.map((p) => (
            <Callout
              key={p.id}
              tone="success"
              title={`Slot ${p.slot?.slotNumber} opened up for you`}
              action={
                <Link to={`/reserve?zoneId=${p.zoneId || ''}&slotId=${p.slotId}`} className="res-btn res-btn--primary res-btn--sm">
                  Book it
                </Link>
              }
            >
              Your waitlisted time {formatDay(p.startTime)} {formatTimeRange(p.startTime, p.endTime)} is available. The offer is held for a short time.
            </Callout>
          ))}

          {rejected.map((v) => (
            <Callout key={v.id} tone="danger" title={`${v.plateNumber} wasn’t approved`} action={<Link to="/vehicles" className="res-btn res-btn--outline res-btn--sm">Resubmit</Link>}>
              {v.rejectionReason || 'The document couldn’t be verified.'}
            </Callout>
          ))}

          {a ? (
            <Link to={`/my-reservations/${a.id}`} className="res-pass" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}>
              <div className="res-pass__stripe" aria-hidden="true" />
              <div className="res-pass__head">
                <div>
                  <p className="res-text-xs res-text-muted">Slot</p>
                  <p className="res-pass__bay">{a.slot?.slotNumber}</p>
                  <p className="res-pass__zone">
                    {a.slot?.zone?.name} · {formatDay(a.startTime)}, {formatTimeRange(a.startTime, a.endTime)}
                  </p>
                </div>
                <Badge status={a.status} />
              </div>
              <div className="res-pass__foot">
                <span className="res-text-sm">
                  {a.status === 'overstay'
                    ? 'Your time is up. Check out when you leave.'
                    : a.status === 'occupied'
                    ? `Parked. Ends ${formatCountdown(a.endTime)}.`
                    : new Date(a.startTime) > new Date()
                      ? `Starts ${formatCountdown(a.startTime)}.`
                      : 'Check in now.'}
                </span>
                <span className="res-text-sm" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
                  Open pass · {referenceOf(a)}
                </span>
              </div>
            </Link>
          ) : (
            <Card>
              <div className="res-cluster res-cluster--between">
                <div>
                  <h2 className="res-section-title">No booking right now</h2>
                  <p className="res-text-sm res-text-muted">
                    {hasVerified
                      ? 'Reserve a slot up to a few days ahead. You can hold one booking at a time.'
                      : pending.length
                        ? 'Your vehicle is being checked. You can book as soon as it’s verified.'
                        : 'Add your vehicle and its OR/CR first. Campus security verifies it before you can book.'}
                  </p>
                </div>
                {hasVerified ? (
                  <Link to="/reserve" className="res-btn res-btn--primary">Reserve a slot</Link>
                ) : (
                  <Link to="/vehicles" className="res-btn res-btn--primary">{pending.length ? 'View vehicles' : 'Add a vehicle'}</Link>
                )}
              </div>
              {data.waiting.length > 0 && (
                <p className="res-helper-text" style={{ marginTop: 'var(--space-3)' }}>
                  You’re on {data.waiting.length} waitlist{data.waiting.length === 1 ? '' : 's'}. <Link to="/my-reservations?tab=waitlist">View</Link>
                </p>
              )}
            </Card>
          )}

          <section className="res-stack" aria-labelledby="now-heading">
            <div className="res-cluster res-cluster--between">
              <h2 id="now-heading" className="res-section-title">Free right now</h2>
              <Link to="/zones" className="res-text-sm">All zones</Link>
            </div>
            <div className="res-options">
              {data.zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  className="res-option"
                  onClick={() => setZonePreview(z)}
                  aria-label={`Preview ${z.name}`}
                >
                  <span className="res-option__title">{z.name}</span>
                  <span className="res-cluster">
                    <span className="res-option__figure res-nums">{z.status === 'closed' ? '—' : z.availableSlots}</span>
                    <span className="res-option__meta">{z.status === 'closed' ? 'closed' : `free of ${z.totalSlots}`}</span>
                  </span>
                  <Badge status={zoneAvailabilityStatus(z)} size="sm" />
                </button>
              ))}
            </div>
          </section>

          {data.notifications.length > 0 && (
            <Card title="Latest updates" headerAction={<Link to="/notifications" className="res-text-sm">All notifications</Link>}>
              <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
                {data.notifications.map((n) => (
                  <li key={n.id}>
                    <span className="res-cell-primary">{n.title}</span>
                    <span className="res-cell-secondary">
                      {n.message} · {formatRelative(n.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <Modal
        isOpen={!!zonePreview}
        onClose={() => setZonePreview(null)}
        title={zonePreview?.name}
        subtitle={zonePreview?.location}
        maxWidth="md"
        footer={
          <>
            <Link to={`/zones/${zonePreview?.id}`} className="res-btn res-btn--outline res-btn--md res-btn--pill" onClick={() => setZonePreview(null)}>
              See slots
            </Link>
            {zonePreview?.status === 'closed' ? (
              <span className="res-text-sm res-text-muted">Closed to new bookings</span>
            ) : (
              <Link to={`/reserve?zoneId=${zonePreview?.id}`} className="res-btn res-btn--primary res-btn--md res-btn--pill" onClick={() => setZonePreview(null)}>
                Reserve here
              </Link>
            )}
          </>
        }
      >
        {zonePreview && (() => {
          const hours = parseOperatingHours(zonePreview.operatingHours);
          return (
            <div className="res-stack">
              <OccupancyDonutChart
                size={190}
                totalLabel="Total slots"
                segments={[
                  { label: 'Available', count: zonePreview.availableSlots || 0, color: '#16A34A' },
                  { label: 'Occupied', count: zonePreview.occupiedSlots || 0, color: '#DC2626' },
                  ...(zonePreview.reservedSlots
                    ? [{ label: 'Reserved', count: zonePreview.reservedSlots, color: '#A6192E' }]
                    : []),
                  ...(zonePreview.maintenanceSlots
                    ? [{ label: 'Maintenance', count: zonePreview.maintenanceSlots, color: '#F59E0B' }]
                    : []),
                ]}
              />

              <ZoneMapPreview
                latitude={zonePreview.latitude}
                longitude={zonePreview.longitude}
                title={zonePreview.name}
                height={190}
              />

              <dl className="res-dl">
                <div className="res-dl__row">
                  <dt>Open</dt>
                  <dd>{formatTimeLabel(hours.open)} – {formatTimeLabel(hours.close)}</dd>
                </div>
                <div className="res-dl__row">
                  <dt>Status</dt>
                  <dd><Badge status={zoneAvailabilityStatus(zonePreview)} size="sm" /></dd>
                </div>
                <div className="res-dl__row">
                  <dt>Slots</dt>
                  <dd className="res-nums">
                    {zonePreview.availableSlots} available · {zonePreview.occupiedSlots} occupied · {zonePreview.maintenanceSlots} maintenance
                  </dd>
                </div>
              </dl>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
