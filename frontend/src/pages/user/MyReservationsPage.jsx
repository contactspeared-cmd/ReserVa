import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Tabs } from '../../components/common/Tabs';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyState, ErrorState } from '../../components/common/EmptyState';
import { Skeleton, SkeletonRows } from '../../components/common/Skeleton';
import { DateFilter, DEFAULT_DATE_FILTER, matchesDateFilter } from '../../components/common/DateFilter';
import { PAST_RESERVATION_STATUSES } from '../../constants/status';
import { formatDay, formatTimeRange, referenceOf } from '../../utils/format';

const isActiveNow = (r, now) =>
  r.status === 'occupied' || (r.status === 'reserved' && new Date(r.startTime) <= now && new Date(r.endTime) > now);
const isUpcoming = (r, now) => r.status === 'reserved' && new Date(r.startTime) > now;

function BookingCard({ r, past }) {
  return (
    <Link to={`/my-reservations/${r.id}`} className={`res-booking-card ${past ? 'res-booking-card--past' : ''}`}>
      <span className="res-booking-card__bay" aria-hidden="true">
        <span className="res-text-xs res-text-muted">Slot</span>
        <strong>{r.slot?.slotNumber}</strong>
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="res-cell-primary">
          {formatDay(r.startTime)}, <span className="res-nums">{formatTimeRange(r.startTime, r.endTime)}</span>
        </span>
        <span className="res-cell-secondary res-truncate">
          {r.slot?.zone?.name} · {r.vehicle?.plateNumber} · <span>{referenceOf(r)}</span>
        </span>
      </span>
      <Badge status={r.status} size="sm" />
    </Link>
  );
}

export const MyReservationsPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [reservations, setReservations] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const activeTab = params.get('tab') || 'all';
  const setActiveTab = (tab) => setParams(tab === 'all' ? {} : { tab }, { replace: true });
  const [searchQuery, setSearchQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(DEFAULT_DATE_FILTER);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [res, zoneRes, waitRes] = await Promise.all([
        api.getMyReservations(),
        api.getZones().catch(() => ({ zones: [] })),
        (api.getMyPreBookings ? api.getMyPreBookings() : Promise.resolve({ preBookings: [] })).catch(() => ({ preBookings: [] })),
      ]);
      setReservations(res.reservations || []);
      setZones(zoneRes.zones || []);
      setWaitlist((waitRes.preBookings || []).filter((p) => ['waiting', 'notified'].includes(p.status)));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['reservation:changed', 'notification:new'], load);

  const now = new Date();
  const counts = useMemo(
    () => ({
      all: reservations.length,
      upcoming: reservations.filter((r) => isUpcoming(r, now)).length,
      active: reservations.filter((r) => isActiveNow(r, now)).length,
      past: reservations.filter((r) => PAST_RESERVATION_STATUSES.includes(r.status)).length,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reservations]
  );

  const query = searchQuery.trim().toLowerCase();
  const filtered = reservations.filter((r) => {
    if (activeTab === 'active' && !isActiveNow(r, now)) return false;
    if (activeTab === 'upcoming' && !isUpcoming(r, now)) return false;
    if (activeTab === 'past' && !PAST_RESERVATION_STATUSES.includes(r.status)) return false;
    if (zoneFilter !== 'all' && r.slot?.zone?.name !== zoneFilter) return false;
    if (!matchesDateFilter(r.startTime, dateFilter)) return false;
    if (!query) return true;
    return [r.referenceCode, r.slot?.zone?.name, r.slot?.slotNumber, r.vehicle?.plateNumber, r.vehicle?.make, r.vehicle?.model, r.status]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  const hasFilters = Boolean(query) || zoneFilter !== 'all' || dateFilter.preset !== 'all';
  const clearFilters = () => {
    setSearchQuery('');
    setZoneFilter('all');
    setDateFilter(DEFAULT_DATE_FILTER);
  };
  const years = [...new Set(reservations.map((r) => new Date(r.startTime).getFullYear()))];

  const cancelWaitlist = async () => {
    setBusy(true);
    try {
      await api.cancelPreBooking(cancelling.id);
      toast.success('You’ve left the waitlist.');
      setCancelling(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'active', label: 'Now', count: counts.active },
    { id: 'past', label: 'Past', count: counts.past },
    { id: 'waitlist', label: 'Waitlist', count: waitlist.length },
  ];

  return (
    <div className="res-page">
      <PageHeader
        title="My bookings"
        description="Open a booking to see its pass, check in or out, extend or cancel."
        actions={
          <Button icon="plus" onClick={() => navigate('/reserve')}>
            Reserve a slot
          </Button>
        }
      />

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} label="Booking status" />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : isLoading ? (
        // Same shape as the loaded page (filter bar, count line, cards) so nothing jumps when data arrives.
        <div className="res-stack" aria-busy="true">
          {activeTab !== 'waitlist' && (
            <>
              <Skeleton height="44px" />
              <Skeleton width="160px" height="14px" variant="text" />
            </>
          )}
          <SkeletonRows rows={4} height={96} />
        </div>
      ) : activeTab === 'waitlist' ? (
        waitlist.length === 0 ? (
          <EmptyState
            bordered
            icon="clock"
            title="You’re not on any waitlist"
            description="When a zone is full for your time, join its waitlist from the booking page. We’ll notify you as soon as a slot opens."
          />
        ) : (
          <ul className="res-booking-list">
            {waitlist.map((p) => (
              <li key={p.id} className="res-booking-card">
                <span className="res-booking-card__bay" aria-hidden="true">
                  <span className="res-text-xs res-text-muted">Zone</span>
                  <strong>{p.zone?.name?.split(' ')[1] || 'Any'}</strong>
                </span>
                <span style={{ minWidth: 0 }}>
                  <span className="res-cell-primary">
                    {formatDay(p.startTime)}, <span className="res-nums">{formatTimeRange(p.startTime, p.endTime)}</span>
                  </span>
                  <span className="res-cell-secondary">
                    {p.zone?.name || 'Any zone'} · {p.vehicle?.plateNumber}
                    {p.status === 'notified' && p.slot ? ` · slot ${p.slot.slotNumber} is being held for you` : ''}
                  </span>
                </span>
                <span className="res-cluster">
                  <Badge status={p.status} size="sm" />
                  {p.status === 'notified' && p.slot && (
                    <Button size="sm" onClick={() => navigate(`/reserve?zoneId=${p.zoneId || p.slot.zoneId || ''}&slotId=${p.slot.id}`)}>
                      Book it
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setCancelling(p)}>
                    Leave
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )
      ) : reservations.length === 0 ? (
        <EmptyState bordered icon="ticket" title="No bookings yet" description="Reserve a slot and your pass will appear here." actionLabel="Reserve a slot" onAction={() => navigate('/reserve')} />
      ) : (
        <div className="res-stack">
          <div className="res-filter-bar">
            <Input
              groupClassName="res-filter-bar__search res-form-group--flush"
              aria-label="Search my reservations"
              type="search"
              leftIcon="search"
              placeholder="Reference, plate, slot or zone"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Select
              groupClassName="res-form-group--flush"
              aria-label="Filter reservations by zone"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              options={[{ value: 'all', label: 'All zones' }, ...zones.map((z) => ({ value: z.name, label: z.name }))]}
            />
            <DateFilter
              value={dateFilter}
              onChange={setDateFilter}
              yearOptions={years}
              ariaLabel="Filter reservations by date"
              monthAriaLabel="Select reservation month"
              yearAriaLabel="Select reservation year"
            />
          </div>

          <p className="res-text-xs res-text-muted" aria-live="polite">
            Showing {filtered.length} of {reservations.length} bookings
          </p>

          {filtered.length === 0 ? (
            <EmptyState
              icon="search"
              title="No bookings match your filters"
              description="Try another tab, zone or date."
              actionLabel={hasFilters ? 'Clear filters' : undefined}
              onAction={clearFilters}
            />
          ) : (
            <ul className="res-booking-list">
              {filtered.map((r) => (
                <li key={r.id}>
                  <BookingCard r={r} past={PAST_RESERVATION_STATUSES.includes(r.status)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={cancelWaitlist}
        isLoading={busy}
        title="Leave this waitlist?"
        message="You won’t be notified when a slot opens for this time. Any slot being held for you is passed to the next driver."
        confirmLabel="Leave waitlist"
        cancelLabel="Stay on it"
      />
    </div>
  );
};
