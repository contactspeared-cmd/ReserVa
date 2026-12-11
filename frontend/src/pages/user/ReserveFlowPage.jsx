import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useBookingFlow, zoneAllowsVehicle, slotFitsVehicle } from '../../hooks/useBookingFlow';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Callout } from '../../components/common/Callout';
import { EmptyState, ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { DateTimePicker } from '../../components/common/DateTimePicker';
import { SlotGridCell } from '../../components/common/SlotGridCell';
import { Badge } from '../../components/common/Badge';
import { formatDay, formatTimeRange, referenceOf, VEHICLE_TYPE_LABEL } from '../../utils/format';
import { formatTimeLabel } from '../../utils/operatingHours';
import { useRules } from '../../utils/rules';

const STEPS = ['Zone', 'Vehicle and time', 'Slot', 'Confirm'];

function Steps({ current }) {
  return (
    <ol className="res-steps" aria-label="Booking progress">
      {STEPS.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo';
        return (
          <li key={label} className={`res-steps__item res-steps__item--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="res-steps__bar" />
            <span className="res-steps__label">
              {i + 1}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function OptionGroup({ label, children }) {
  return (
    <div role="radiogroup" aria-label={label} className="res-options">
      {children}
    </div>
  );
}

function Option({ checked, onSelect, disabled, children }) {
  return (
    <button type="button" role="radio" aria-checked={checked} className="res-option" onClick={onSelect} disabled={disabled}>
      {children}
    </button>
  );
}

export const ReserveFlowPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const location = useLocation();
  // Shown each time someone with a booking comes here to reserve.
  const [bookedNotice, setBookedNotice] = useState(true);
  useEffect(() => setBookedNotice(true), [location.key]);
  const rules = useRules();
  const flow = useBookingFlow({ initialZoneId: params.get('zoneId'), initialSlotId: params.get('slotId') });
  const [step, setStep] = useState(params.get('zoneId') ? 1 : 0);
  const [busy, setBusy] = useState(false);
  const [pickMode, setPickMode] = useState(params.get('slotId') ? 'choose' : 'auto');

  const altOffer = params.get('alt') === '1';
  const altPreBookId = params.get('preBook');
  const altFromZone = params.get('from');
  const [altDismissed, setAltDismissed] = useState(false);

  useLiveRefresh(['slot:updated', 'reservation:changed'], flow.reloadSlots, { enabled: step >= 2 });

  // Zone picked from a link but it doesn't exist any more.
  useEffect(() => {
    if (!flow.isLoading && step > 0 && !flow.zone) setStep(0);
  }, [flow.isLoading, flow.zone, step]);

  const vehicleFits = !flow.vehicle || !flow.zone || zoneAllowsVehicle(flow.zone, flow.vehicle);
  const canContinue = [
    Boolean(flow.zone) && flow.zone.status !== 'closed',
    Boolean(flow.vehicle) && flow.timeWindow.valid && vehicleFits,
    flow.bookableSlots.length > 0 && (pickMode === 'auto' || Boolean(flow.slot)),
    true,
  ][step];

  const chosenSlot = pickMode === 'auto' ? flow.bookableSlots[0] : flow.slot;

  const hasMotorcycleMismatch = flow.availableSlots.some(
    (s) => s.vehicleType === 'motorcycle' && !slotFitsVehicle(s, flow.vehicle)
  );
  const hasCarMismatch = flow.availableSlots.some(
    (s) => s.vehicleType !== 'motorcycle' && !slotFitsVehicle(s, flow.vehicle)
  );
  const hasRegisteredMotorcycle = flow.vehicles.some((v) => v.type === 'motorcycle');

  const confirm = async () => {
    setBusy(true);
    try {
      const reservation = await flow.book(chosenSlot);
      toast.success(`Slot ${reservation.slot?.slotNumber} reserved.`);
      navigate(`/my-reservations/${reservation.id}?new=1`);
    } catch (err) {
      toast.error(err.message);
      if (err.status === 409) {
        await flow.reloadSlots();
        setStep(2);
      }
    } finally {
      setBusy(false);
    }
  };

  const joinWaitlist = async () => {
    setBusy(true);
    try {
      const res = await flow.joinWaitlist();
      toast.success(res.message);
      navigate('/my-reservations?tab=waitlist');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  /** Declines the alternative-zone offer and keeps the waitlist place. */
  const keepWaiting = async () => {
    setBusy(true);
    try {
      if (altPreBookId) await api.releasePreBooking(altPreBookId);
      toast.success('Offer declined. You keep your place in the waitlist.');
      navigate('/my-reservations?tab=waitlist');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const summary = useMemo(
    () => [
      ['Zone', flow.zone?.name],
      ['Vehicle', flow.vehicle ? `${flow.vehicle.plateNumber} · ${VEHICLE_TYPE_LABEL[flow.vehicle.type]}` : null],
      [
        'When',
        flow.timeWindow.valid ? `${formatDay(flow.timeWindow.startIso)}, ${formatTimeRange(flow.timeWindow.startIso, flow.timeWindow.endIso)}` : null,
      ],
      ['Slot', step >= 2 ? (pickMode === 'auto' ? (chosenSlot ? `${chosenSlot.slotNumber} (first free)` : null) : flow.slot?.slotNumber) : null],
    ],
    [flow.zone, flow.vehicle, flow.timeWindow, step, pickMode, chosenSlot, flow.slot]
  );

  if (flow.isLoading) {
    return (
      <div className="res-page">
        <PageHeader title="Reserve a slot" />
        <SkeletonRows rows={4} height={72} />
      </div>
    );
  }

  if (flow.loadError) {
    return (
      <div className="res-page">
        <PageHeader title="Reserve a slot" />
        <ErrorState message={flow.loadError} onRetry={flow.reload} />
      </div>
    );
  }

  if (flow.activeReservation) {
    const r = flow.activeReservation;
    return (
      <div className="res-page">
        <PageHeader title="Reserve a slot" />
        <Callout
          tone="info"
          title="You already have a booking"
          action={
            <Link to={`/my-reservations/${r.id}`} className="res-btn res-btn--primary res-btn--sm">
              Open pass
            </Link>
          }
        >
          {referenceOf(r)} · slot {r.slot?.slotNumber} at {r.slot?.zone?.name}, {formatDay(r.startTime)} {formatTimeRange(r.startTime, r.endTime)}.
          You can hold one booking at a time; cancel or finish it to book again.
        </Callout>
        <Modal
          isOpen={bookedNotice}
          onClose={() => setBookedNotice(false)}
          maxWidth="sm"
          title="You already have a booking"
          footer={
            <>
              <Button variant="outline" onClick={() => setBookedNotice(false)}>Close</Button>
              <Button onClick={() => navigate(`/my-reservations/${r.id}`)}>Open pass</Button>
            </>
          }
        >
          <div className="res-stack res-stack--sm">
            <dl className="res-dl">
              <div className="res-dl__row"><dt>Slot</dt><dd>{r.slot?.slotNumber}, {r.slot?.zone?.name}</dd></div>
              <div className="res-dl__row"><dt>When</dt><dd>{formatDay(r.startTime)}, {formatTimeRange(r.startTime, r.endTime)}</dd></div>
              <div className="res-dl__row"><dt>Vehicle</dt><dd>{r.vehicle?.plateNumber}</dd></div>
            </dl>
            <p>
              {r.status === 'reserved'
                ? 'You can hold one booking at a time. Cancel this one to book another.'
                : 'You can hold one booking at a time. Check out of this one to book another.'}
            </p>
          </div>
        </Modal>
      </div>
    );
  }

  if (flow.verifiedVehicles.length === 0) {
    const pending = flow.vehicles.some((v) => v.verificationStatus === 'pending');
    return (
      <div className="res-page">
        <PageHeader title="Reserve a slot" />
        <EmptyState
          bordered
          icon="car"
          title={pending ? 'Your vehicle is still being checked' : 'Add a vehicle first'}
          description={
            pending
              ? 'Campus security reviews each OR/CR before it can be used. You’ll get a notification as soon as it’s verified.'
              : 'Only vehicles verified by campus security can book. Register one with its OR/CR to get started.'
          }
          actionLabel={pending ? 'View my vehicles' : 'Add a vehicle'}
          onAction={() => navigate('/vehicles')}
        />
      </div>
    );
  }

  return (
    <div className="res-page">
      <PageHeader title="Reserve a slot" description="Pick where, when and which vehicle. Arrive within the grace period and check in from your pass." />

      {altOffer && !altDismissed && (
        <Callout
          tone="info"
          title="A slot opened at another zone"
          action={
            <div className="res-cluster">
              <Button variant="outline" size="sm" onClick={keepWaiting} isLoading={busy}>
                Keep waiting
              </Button>
              <Button size="sm" onClick={() => setAltDismissed(true)}>
                Book here
              </Button>
            </div>
          }
        >
          You’re waiting for {altFromZone || 'another zone'}, but a slot is free here for your window. Book
          it here instead, or keep your place in line.
        </Callout>
      )}

      <Steps current={step} />

      <div className="res-booking">
        <Card>
          {step === 0 && (
            <section aria-labelledby="step-zone" className="res-stack">
              <h2 id="step-zone" className="res-section-title">Where do you want to park?</h2>
              <OptionGroup label="Parking zone">
                {flow.zones.map((z) => {
                  const closed = z.status === 'closed';
                  return (
                    <Option key={z.id} checked={flow.zoneId === z.id} onSelect={() => flow.setZoneId(z.id)} disabled={closed}>
                      <span className="res-option__title">{z.name}</span>
                      <span className="res-option__meta">{z.location}</span>
                      <span className="res-cluster" style={{ marginTop: 6 }}>
                        {closed ? (
                          <Badge status="closed" size="sm" />
                        ) : (
                          <>
                            <span className="res-option__figure res-nums">{z.availableSlots}</span>
                            <span className="res-option__meta">free now of {z.totalSlots}</span>
                          </>
                        )}
                      </span>
                      <span className="res-option__meta">
                        {z.operatingHours}
                        {z.allowedVehicleType !== 'mixed' ? ` · ${z.allowedVehicleType === 'car' ? 'cars only' : 'motorcycles only'}` : ''}
                      </span>
                    </Option>
                  );
                })}
              </OptionGroup>
            </section>
          )}

          {step === 1 && (
            <section aria-labelledby="step-when" className="res-stack res-stack--lg">
              <div className="res-stack">
                <h2 id="step-when" className="res-section-title">Which vehicle?</h2>
                <OptionGroup label="Vehicle">
                  {flow.verifiedVehicles.map((v) => (
                    <Option key={v.id} checked={flow.vehicleId === v.id} onSelect={() => flow.setVehicleId(v.id)}>
                      <span className="res-option__title res-code" style={{ fontSize: 'var(--font-size-md)' }}>{v.plateNumber}</span>
                      <span className="res-option__meta">{[VEHICLE_TYPE_LABEL[v.type], v.make, v.model, v.color].filter(Boolean).join(' · ')}</span>
                    </Option>
                  ))}
                </OptionGroup>
                {flow.vehicles.length > flow.verifiedVehicles.length && (
                  <p className="res-helper-text">Vehicles still being checked don’t appear here.</p>
                )}
                {!vehicleFits && (
                  <Callout tone="warning">
                    {flow.zone.name} only takes {flow.zone.allowedVehicleType === 'car' ? 'cars' : 'motorcycles'}. Choose another vehicle or go back and pick another zone.
                  </Callout>
                )}
              </div>
              <DateTimePicker
                label="When?"
                selectedDate={flow.date}
                startTime={flow.startTime}
                durationHours={flow.durationHours}
                onDateChange={flow.setDate}
                onStartTimeChange={flow.setStartTime}
                onDurationChange={flow.setDurationHours}
                operatingHours={flow.operatingHours}
                maxDaysAhead={rules.maxDaysAhead}
                maxDurationHours={rules.maxDurationHours}
              />
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="step-slot" className="res-stack">
              <div className="res-cluster res-cluster--between">
                <h2 id="step-slot" className="res-section-title">Choose a slot</h2>
                {flow.availableSlots.length > 0 && (
                  <div className="res-tabs res-tabs--segmented" role="radiogroup" aria-label="How to pick a slot">
                    <button type="button" role="radio" aria-checked={pickMode === 'auto'} className={`res-tab res-tab--segmented ${pickMode === 'auto' ? 'res-tab--active' : ''}`} onClick={() => setPickMode('auto')}>
                      Any free slot
                    </button>
                    <button type="button" role="radio" aria-checked={pickMode === 'choose'} className={`res-tab res-tab--segmented ${pickMode === 'choose' ? 'res-tab--active' : ''}`} onClick={() => setPickMode('choose')}>
                      Let me choose
                    </button>
                  </div>
                )}
              </div>

              {flow.preferredSlotUnavailable && (() => {
                const mismatch = flow.preferredSlot && !slotFitsVehicle(flow.preferredSlot, flow.vehicle);
                return (
                  <Callout
                    tone="warning"
                    title={mismatch ? 'The bay you picked doesn’t fit your vehicle' : 'The bay you picked isn’t free for this time'}
                  >
                    {flow.preferredSlot?.slotNumber ? `Slot ${flow.preferredSlot.slotNumber}` : 'Your chosen slot'}{' '}
                    {mismatch
                      ? `is a ${flow.preferredSlot.vehicleType === 'motorcycle' ? 'motorcycle' : 'car'} bay and can’t be booked with your selected vehicle. Pick another slot below.`
                      : 'has no free space in this window. Change the time on the previous step, or pick another slot below.'}
                  </Callout>
                );
              })()}

              {flow.slotsLoading && !flow.slots.length ? (
                <SkeletonRows rows={3} height={56} />
              ) : flow.slotsError ? (
                <ErrorState message={flow.slotsError} onRetry={flow.reloadSlots} bordered={false} />
              ) : (
                <>
                  {flow.bookableSlots.length === 0 && (
                    <div className="res-stack">
                      <Callout tone="warning" title="No free slots for this time">
                        Every {flow.vehicle?.type === 'motorcycle' ? 'motorcycle' : 'car'} slot in {flow.zone?.name} is taken for{' '}
                        {formatTimeRange(flow.timeWindow.startIso, flow.timeWindow.endIso)}. Try another time, or join the waitlist and we’ll notify you
                        when one opens.
                      </Callout>
                      <div className="res-cluster">
                        <Button onClick={joinWaitlist} isLoading={busy} icon="bell">
                          Join the waitlist
                        </Button>
                        <Button variant="outline" onClick={() => setStep(1)}>
                          Change the time
                        </Button>
                      </div>
                    </div>
                  )}

                  {pickMode === 'auto' && flow.bookableSlots.length > 0 && (
                    <p className="res-text-sm">
                      <strong className="res-nums">{flow.bookableSlots.length}</strong> slots fit your {VEHICLE_TYPE_LABEL[flow.vehicle?.type]?.toLowerCase()} for this time.
                      We’ll give you <span className="res-code">{chosenSlot?.slotNumber}</span>.
                    </p>
                  )}

                  {pickMode === 'choose' && flow.availableSlots.length > 0 && (
                    <>
                      <div className="res-slot-grid" aria-label="Slots for this time">
                        {flow.availableSlots.map((s) => {
                          const fits = slotFitsVehicle(s, flow.vehicle);
                          return (
                            <SlotGridCell
                              key={s.id}
                              slotNumber={s.slotNumber}
                              status="available"
                              vehicleType={s.vehicleType}
                              isSelected={flow.slotId === s.id}
                              disabled={!fits}
                              className={fits ? '' : 'res-slot-cell--mismatch'}
                              onClick={() => flow.setSlotId(s.id)}
                            />
                          );
                        })}
                      </div>
                      {(hasMotorcycleMismatch || hasCarMismatch) && (
                        <p className="res-helper-text">
                          {hasMotorcycleMismatch && (
                            <>
                              Motorcycle bays are shown but can only be booked with a motorcycle.
                              {!hasRegisteredMotorcycle ? ' You don’t have a registered motorcycle yet - add one under My Vehicles.' : ''}
                            </>
                          )}
                          {hasCarMismatch && ' Car bays can only be booked with a car.'}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
            </section>
          )}

          {step === 3 && (
            <section aria-labelledby="step-confirm" className="res-stack">
              <h2 id="step-confirm" className="res-section-title">Check and confirm</h2>
              <dl className="res-dl">
                {summary.map(([k, v]) => (
                  <div key={k} className="res-dl__row">
                    <dt>{k}</dt>
                    <dd>{v || '—'}</dd>
                  </div>
                ))}
              </dl>
              <Callout tone="info">
                Arrive and check in within {rules.gracePeriodMinutes} minutes of {formatTimeLabel(flow.startTime)}, or the slot is released and the booking is marked as a no-show.
              </Callout>
            </section>
          )}

          <div className="res-booking__nav">
            <Button variant="ghost" icon="chevronLeft" onClick={() => (step === 0 ? navigate(-1) : setStep(step - 1))}>
              Back
            </Button>
            {step < 3 ? (
              <Button iconPosition="right" icon="chevronRight" onClick={() => setStep(step + 1)} disabled={!canContinue}>
                Continue
              </Button>
            ) : (
              <Button icon="check" onClick={confirm} isLoading={busy} loadingText="Reserving">
                Reserve slot
              </Button>
            )}
          </div>
        </Card>

        <aside className="res-booking__summary" aria-label="Your booking so far">
          <Card title="Your booking">
            <dl className="res-dl">
              {summary.map(([k, v]) => (
                <div key={k} className="res-dl__row">
                  <dt>{k}</dt>
                  <dd className={v ? '' : 'res-text-muted'} style={v ? undefined : { fontWeight: 400 }}>
                    {v || 'Not chosen'}
                  </dd>
                </div>
              ))}
            </dl>
            {flow.waitlist.length > 0 && (
              <p className="res-helper-text" style={{ marginTop: 'var(--space-4)' }}>
                You’re on {flow.waitlist.length} waitlist{flow.waitlist.length === 1 ? '' : 's'}.{' '}
                <Link to="/my-reservations?tab=waitlist">View</Link>
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
};
