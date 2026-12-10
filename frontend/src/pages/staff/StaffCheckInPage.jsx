import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRules } from '../../utils/rules';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useStaffScope } from '../../context/StaffScopeContext';
import { useToast } from '../../context/ToastContext';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { Callout } from '../../components/common/Callout';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { EmptyState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { usePaged } from '../../hooks/usePaged';
import { parseScan } from '../../utils/qr';
import { QrScanner } from '../../components/console/QrScanner';
import { reservationActions } from '../../components/console/ReservationsTable';
import { useReservationActions } from '../../components/console/useReservationActions';
import { formatCountdown, formatDay, formatTime, formatTimeRange, referenceOf, toCampusDateString, VEHICLE_TYPE_LABEL } from '../../utils/format';

const LEAVING_WINDOW_MS = 30 * 60000;

/** Whether the desk can record this vehicle leaving through the gate. */
const canExit = (r) =>
  !r.exitedAt &&
  (['occupied', 'overstay'].includes(r.status) ||
    (r.status === 'expired' && r.checkedOutAt && Date.now() - new Date(r.checkedOutAt).getTime() < LEAVING_WINDOW_MS));

const DURATIONS = [30, 60, 120, 180, 240, 360, 480];

function ResultCard({ r, highlight, onAction, busyId, onWalkIn, onExit, exitingId }) {
  const { gracePeriodMinutes } = useRules();
  const { gone, actions } = (() => {
    const leaves = Boolean(onExit) && canExit(r);
    // One way out: the exit button also checks the driver out.
    return { gone: leaves, actions: reservationActions(r.status).filter((a) => !(leaves && a.status === 'expired')) };
  })();
  const stillParked = ['occupied', 'overstay'].includes(r.status);
  const late = r.status === 'reserved' && Date.now() > Math.max(new Date(r.startTime).getTime(), r.graceFrom ? new Date(r.graceFrom).getTime() : 0) + gracePeriodMinutes * 60000;
  const isTerminal = !canExit(r) && ['expired', 'no_show', 'cancelled'].includes(r.status);
  return (
    <div className={`res-desk-result ${highlight ? 'res-desk-result--match' : ''}`}>
      <span className="res-booking-card__bay" style={{ height: 'auto', minHeight: 72 }}>
        <span className="res-text-xs res-text-muted">Slot</span>
        <strong>{r.slot?.slotNumber}</strong>
      </span>
      <div className="res-stack res-stack--sm" style={{ minWidth: 0 }}>
        <div className="res-cluster res-cluster--between">
          <span className="res-code" style={{ fontSize: 'var(--font-size-md)' }}>{r.vehicle?.plateNumber}</span>
          <Badge status={r.status} size="sm" />
        </div>
        <span className="res-text-sm">
          {r.user?.fullName} · {VEHICLE_TYPE_LABEL[r.vehicle?.type]}
          {r.vehicle?.model ? ` · ${r.vehicle.model}` : ''}
          {r.vehicle?.color ? ` · ${r.vehicle.color}` : ''}
        </span>
        <span className="res-cell-secondary">
          {referenceOf(r)} · {formatDay(r.startTime)} {formatTimeRange(r.startTime, r.endTime)}
          {r.slot?.zone?.name ? ` · ${r.slot.zone.name}` : ''}
        </span>
        {late && <Callout tone="warning">Past the {gracePeriodMinutes}-minute grace period. Check in only if the driver is here now.</Callout>}
        {isTerminal && (
          <Callout tone="info" title="This booking is already closed">
            {r.status === 'no_show' ? 'It was marked as a no-show. ' : r.status === 'expired' ? 'It has already ended. ' : 'It was cancelled. '}
            If the driver is at the gate now, check them in as a walk-in.
            {onWalkIn && (
              <div style={{ marginTop: '8px' }}>
                <Button size="sm" variant="outline" onClick={onWalkIn}>
                  Open walk-in
                </Button>
              </div>
            )}
          </Callout>
        )}
        {r.exitedAt && <p className="res-text-sm res-text-muted">Left through the gate at {formatTime(r.exitedAt)}.</p>}
        {gone && (
          <Button size="sm" icon="logout" isLoading={exitingId === r.id} onClick={() => onExit(r)}>
            {stillParked ? 'Check out and leave' : 'Has left'}
          </Button>
        )}
        {actions.length > 0 && (
          <div className="res-cluster">
            {actions.map((a) => (
              <Button
                key={a.status}
                size={a.variant === 'primary' ? 'md' : 'sm'}
                variant={a.variant}
                isLoading={busyId === `${r.id}:${a.status}`}
                disabled={Boolean(busyId)}
                onClick={() => onAction(r, a.status)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function WalkInDialog({ isOpen, onClose, scope, onDone }) {
  const toast = useToast();
  const [plate, setPlate] = useState('');
  const [results, setResults] = useState(null);
  const [vehicle, setVehicle] = useState(null);
  const [duration, setDuration] = useState(120);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setPlate('');
      setResults(null);
      setVehicle(null);
      setError(null);
    }
  }, [isOpen]);

  const search = async (e) => {
    e.preventDefault();
    if (plate.trim().length < 2) return;
    setBusy(true);
    try {
      const res = await api.lookupStaffVehicle(plate.trim(), scope);
      setResults(res.vehicles);
      setVehicle(res.vehicles.length === 1 ? res.vehicles[0] : null);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const res = await api.createWalkIn({ vehicleId: vehicle.id, durationMinutes: duration }, scope);
      toast.success(res.message);
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const blocked = vehicle && (vehicle.verificationStatus !== 'verified' || vehicle.reservations.length > 0 || vehicle.user.status === 'suspended');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Check in a walk-in"
      subtitle="For a registered driver who arrived without a booking. We assign the first free slot that fits."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button icon="check" onClick={submit} disabled={!vehicle || blocked} isLoading={busy && Boolean(vehicle)}>
            Check in now
          </Button>
        </>
      }
    >
      <div className="res-stack">
        <form onSubmit={search} className="res-desk__search">
          <Input aria-label="Plate number" placeholder="Plate number" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} autoComplete="off" />
          <Button type="submit" variant="outline" icon="search" isLoading={busy && !vehicle}>Find</Button>
        </form>
        {error && <Callout tone="danger">{error}</Callout>}
        {results && results.length === 0 && (
          <Callout tone="warning" title="No registered vehicle with that plate">
            The driver needs to register the vehicle in ReserVa and have it verified before they can park.
          </Callout>
        )}
        {results && results.length > 1 && (
          <div className="res-options" role="radiogroup" aria-label="Matching vehicles">
            {results.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={vehicle?.id === v.id} className="res-option" onClick={() => setVehicle(v)}>
                <span className="res-option__title res-code">{v.plateNumber}</span>
                <span className="res-option__meta">{v.user.fullName}</span>
              </button>
            ))}
          </div>
        )}
        {vehicle && (
          <Card>
            <div className="res-stack res-stack--sm">
              <div className="res-cluster res-cluster--between">
                <span className="res-code" style={{ fontSize: 'var(--font-size-md)' }}>{vehicle.plateNumber}</span>
                <Badge status={vehicle.verificationStatus} size="sm" />
              </div>
              <span className="res-text-sm">{vehicle.user.fullName} · {vehicle.user.email}</span>
              <span className="res-cell-secondary">{[VEHICLE_TYPE_LABEL[vehicle.type], vehicle.make, vehicle.model, vehicle.color].filter(Boolean).join(' · ')}</span>
              {vehicle.verificationStatus !== 'verified' && <Callout tone="danger">This vehicle isn’t verified, so it can’t be checked in.</Callout>}
              {vehicle.user.status === 'suspended' && <Callout tone="danger">The owner’s account is suspended.</Callout>}
              {vehicle.reservations[0] && (
                <Callout tone="info" title="Already booked">
                  {vehicle.reservations[0].referenceCode} · slot {vehicle.reservations[0].slot.slotNumber}. Look it up on the desk instead.
                </Callout>
              )}
              {!blocked && (
                <Select
                  label="Staying for"
                  groupClassName="res-form-group--flush"
                  value={String(duration)}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  options={DURATIONS.map((m) => ({ value: String(m), label: m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}` }))}
                />
              )}
            </div>
          </Card>
        )}
      </div>
    </Modal>
  );
}

export const StaffCheckInPage = () => {
  const { scope, zoneId, ready, zones, setZoneId } = useStaffScope();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [bayResult, setBayResult] = useState(null);
  const [bayError, setBayError] = useState(null);
  const [walkIn, setWalkIn] = useState(false);
  const [arrivals, setArrivals] = useState(null);
  const [parked, setParked] = useState([]);
  const [leaving, setLeaving] = useState([]);
  const [exitingId, setExitingId] = useState(null);
  const [toExit, setToExit] = useState(null);
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const inputRef = useRef(null);
  const resultsRef = useRef(null);
  const [later, setLater] = useState([]);
  const [listError, setListError] = useState(null);
  const [elsewhere, setElsewhere] = useState(null);
  const lastQuery = useRef('');

  const arrivalsPage = usePaged(arrivals || [], 8, 'driver');
  const leavingPage = usePaged(leaving, 8, 'car');
  const parkedPage = usePaged(parked, 8, 'car');

  const loadLists = useCallback(async () => {
    if (!ready) return;
    try {
      const today = toCampusDateString();
      const [due, here, late, out] = await Promise.all([
        api.getStaffReservations({ ...scope, status: 'reserved', sort: 'startTime', dir: 'asc', pageSize: 200 }),
        api.getStaffReservations({ ...scope, status: 'occupied', sort: 'startTime', dir: 'asc', pageSize: 200 }),
        api.getStaffReservations({ ...scope, status: 'overstay', sort: 'startTime', dir: 'asc', pageSize: 200 }),
        api.getStaffLeaving(scope),
      ]);
      const isToday = (r) => toCampusDateString(r.startTime) <= today;
      setArrivals(due.reservations.filter(isToday));
      setLater(due.reservations.filter((r) => !isToday(r)));
      setListError(null);
      // Cars past their time come first: the next driver may be waiting.
      setParked([...late.reservations, ...here.reservations]);
      setLeaving(out.reservations);
    } catch (err) {
      setArrivals([]);
      setListError(err.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zoneId]);

  const lookup = useCallback(
    async (term) => {
      const q = term.trim();
      if (q.length < 2) return;
      lastQuery.current = q;
      setSearching(true);
      setSearchError(null);
      try {
        const res = await api.lookupStaffReservation(q, scope);
        setResults(res.reservations);
        setElsewhere(res.elsewhere || null);
        // On a phone the result is below the fold.
        requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
      } catch (err) {
        setSearchError(err.message);
        setResults(null);
      } finally {
        setSearching(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [zoneId]
  );

  const refreshAll = async () => {
    await loadLists();
    if (lastQuery.current) await lookup(lastQuery.current);
  };

  useEffect(() => {
    loadLists();
  }, [loadLists]);
  useLiveRefresh(['reservation:changed'], refreshAll);

  const { request, busyId, dialog } = useReservationActions({
    perform: (r, status, reason, opts) => api.updateStaffReservationStatus(r.id, status, scope, reason, opts),
    bayEmpty: (r) => api.staffBayEmpty(r.id, scope),
    onDone: refreshAll,
  });

  // Opened from an alert (?q=<reference>&zone=<id>) or a QR code (?q= or ?bay=)
  const asked = params.get('q');
  const askedBay = params.get('bay');
  const askedZone = Number(params.get('zone')) || null;
  useEffect(() => {
    if (!ready || !(asked || askedBay)) return;
    if (askedBay) {
      setParams({}, { replace: true });
      onScan(askedBay);
      return;
    }
    if (askedZone && askedZone !== zoneId && zones.some((z) => z.id === askedZone)) {
      setZoneId(askedZone);
      return;
    }
    setQuery(asked);
    lookup(asked);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, askedBay, askedZone, ready, zoneId, lookup]);

  // The car is at the gate: checks it out if the driver forgot, and records that it left.
  const confirmExit = async (r, sure = false) => {
    if (!sure && ['occupied', 'overstay'].includes(r.status)) {
      setToExit(r);
      return;
    }
    setExitingId(r.id);
    try {
      const res = await api.confirmStaffExit(r.id, scope);
      toast.success(res.message);
      setBayResult(null);
      setToExit(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExitingId(null);
      await refreshAll();
    }
  };

  const onScan = async (text) => {
    setScanning(false);
    const { bay, q: scanned } = parseScan(text);

    // Bay stickers carry a signed token; everything else is a pass reference.
    if (bay) {
      setBayError(null);
      setBayResult(null);
      setResults(null);
      try {
        setBayResult(await api.scanStaffBay(bay));
      } catch (err) {
        setBayError(err.message);
      }
      return;
    }

    setBayResult(null);
    setBayError(null);
    setQuery(scanned);
    lookup(scanned);
  };

  return (
    <div className="res-page">
      <PageHeader
        title="Check-in desk"
        description="Scan a driver’s pass or type the reference or plate, then check them in or out."
        actions={<Button variant="outline" icon="walk" onClick={() => setWalkIn(true)}>Walk-in</Button>}
      />

      <div className="res-desk">
        <div className="res-stack">
          <Card>
            <form
              className="res-desk__search"
              onSubmit={(e) => {
                e.preventDefault();
                lookup(query);
              }}
            >
              <Input
                ref={inputRef}
                aria-label="Reference code or plate number"
                placeholder="WMSU-RES-… or plate"
                value={query}
                onChange={(e) => setQuery(e.target.value.toUpperCase())}
                autoComplete="off"
                autoFocus
              />
              <Button type="submit" icon="search" isLoading={searching} aria-label="Look up">Find</Button>
              <Button type="button" variant="outline" icon="camera" onClick={() => setScanning(true)} aria-label="Scan QR code with camera" />
            </form>
            {scanning && (
              <div style={{ marginTop: 'var(--space-4)' }}>
                <QrScanner onScan={onScan} onClose={() => setScanning(false)} />
              </div>
            )}
          </Card>

          <div ref={resultsRef} />
          {listError && <Callout tone="danger" title="Couldn’t load your zone’s bookings">{listError}</Callout>}
          {searchError && <Callout tone="danger">{searchError}</Callout>}
          {bayError && <Callout tone="danger">{bayError}</Callout>}
          {bayResult && (
            <Card
              title={`Bay ${bayResult.slot.slotNumber}`}
              subtitle={`${bayResult.slot.zone.name} · ${VEHICLE_TYPE_LABEL[bayResult.slot.vehicleType] || bayResult.slot.vehicleType}`}
            >
              {bayResult.reservation ? (
                <ResultCard r={bayResult.reservation} highlight onAction={request} busyId={busyId} onExit={confirmExit} exitingId={exitingId} />
              ) : (
                <Callout tone="info" title="This bay is free right now">
                  No active booking is parked here. Use Walk-in if a driver arrived without a booking.
                </Callout>
              )}
            </Card>
          )}
          {results && results.length === 0 && elsewhere && (
            <Callout tone="warning" title={`This booking is for ${elsewhere.name}`}>
              Send the driver to that zone. Its staff can check them in.
            </Callout>
          )}
          {results && results.length === 0 && !elsewhere && (
            <EmptyState
              bordered
              icon="search"
              title="No booking found"
              description="Check the reference or plate. If the driver has no booking, use Walk-in."
              actionLabel="Walk-in"
              onAction={() => setWalkIn(true)}
            />
          )}
          {results && results.length > 0 && (
            <div className="res-stack res-stack--sm" aria-live="polite">
              {results.map((r, i) => (
                <ResultCard key={r.id} r={r} highlight={i === 0} onAction={request} busyId={busyId} onWalkIn={() => setWalkIn(true)} onExit={confirmExit} exitingId={exitingId} />
              ))}
            </div>
          )}
        </div>

        <div className="res-stack">
          <Card title="Arriving today" subtitle="Booked, not checked in yet">
            {!arrivals ? (
              <SkeletonRows rows={3} height={40} />
            ) : arrivals.length === 0 ? (
              <p className="res-text-sm res-text-muted">No more arrivals expected today.</p>
            ) : (
              <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
                {arrivalsPage.visible.map((r) => (
                  <li key={r.id} className="res-cluster res-cluster--between" style={{ flexWrap: 'nowrap' }}>
                    <button type="button" className="res-notice__body" onClick={() => { setQuery(r.referenceCode); setResults([r]); lastQuery.current = r.referenceCode; }}>
                      <span className="res-cell-primary"><span className="res-code">{r.slot?.slotNumber}</span> · {r.vehicle?.plateNumber} · {r.user?.fullName}</span>
                      <span className="res-cell-secondary">{formatTime(r.startTime)} · {formatCountdown(r.startTime)}</span>
                    </button>
                    <Button size="sm" onClick={() => request(r, 'occupied')} disabled={Boolean(busyId)}>Check in</Button>
                  </li>
                ))}
              </ul>
            )}
            {arrivalsPage.pager}
          </Card>
          {leaving.length > 0 && (
            <Card title="Heading to the gate" subtitle="Left their bay in the last 30 minutes">
              <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
                {leavingPage.visible.map((r) => (
                  <li key={r.id} className="res-cluster res-cluster--between" style={{ flexWrap: 'nowrap' }}>
                    <span style={{ minWidth: 0 }}>
                      <span className="res-cell-primary">{r.vehicle?.plateNumber} · <span className="res-code">{r.slot?.slotNumber}</span></span>
                      <span className="res-cell-secondary">Left the bay at {formatTime(r.checkedOutAt)}</span>
                    </span>
                    <Button size="sm" variant="outline" isLoading={exitingId === r.id} onClick={() => confirmExit(r)}>Has left</Button>
                  </li>
                ))}
              </ul>
              {leavingPage.pager}
            </Card>
          )}
          {later.length > 0 && (
            <Card
              title="Booked for later"
              subtitle={`${later.length} upcoming`}
              headerAction={<Link to="/staff/reservations" className="res-text-sm">See all</Link>}
            >
              <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
                {later.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <span className="res-cell-primary"><span className="res-code">{r.slot?.slotNumber}</span> · {r.vehicle?.plateNumber} · {r.user?.fullName}</span>
                    <span className="res-cell-secondary">{formatDay(r.startTime)}, {formatTimeRange(r.startTime, r.endTime)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Parked now" subtitle={`${parked.length} vehicle${parked.length === 1 ? '' : 's'}`}>
            {parked.length === 0 ? (
              <p className="res-text-sm res-text-muted">Nobody is checked in right now.</p>
            ) : (
              <ul className="res-stack res-stack--sm" style={{ listStyle: 'none' }}>
                {parkedPage.visible.map((r) => (
                  <li key={r.id} className="res-cluster res-cluster--between" style={{ flexWrap: 'nowrap' }}>
                    <span style={{ minWidth: 0 }}>
                      <span className="res-cell-primary"><span className="res-code">{r.slot?.slotNumber}</span> · {r.vehicle?.plateNumber} · {r.user?.fullName}</span>
                      {r.status === 'overstay' ? (
                        <span className="res-cell-secondary" style={{ color: 'var(--color-danger, #B91C1C)', fontWeight: 600 }}>Should have left at {formatTime(r.endTime)}</span>
                      ) : (
                        <span className="res-cell-secondary">Until {formatTime(r.endTime)}</span>
                      )}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => request(r, 'expired')} disabled={Boolean(busyId)}>Check out</Button>
                  </li>
                ))}
              </ul>
            )}
            {parkedPage.pager}
          </Card>
        </div>
      </div>

      {dialog}
      <ConfirmModal
        isOpen={Boolean(toExit)}
        onClose={() => setToExit(null)}
        onConfirm={() => confirmExit(toExit, true)}
        isLoading={Boolean(exitingId)}
        title={`Has ${toExit?.vehicle?.plateNumber} left?`}
        message={`This checks ${toExit?.user?.fullName || 'the driver'} out of bay ${toExit?.slot?.slotNumber}, frees it, and records that the car has left.`}
        confirmLabel="Check out and leave"
      />
      <WalkInDialog isOpen={walkIn} onClose={() => setWalkIn(false)} scope={scope} onDone={refreshAll} />
    </div>
  );
};
