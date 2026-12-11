import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Callout } from '../../components/common/Callout';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { passQr } from '../../utils/qr';
import { QRCodeSvg } from '../../components/common/QRCodeSvg';
import { ErrorState } from '../../components/common/EmptyState';
import { Skeleton } from '../../components/common/Skeleton';
import { getGoogleMapsDirectionsUrl, getGoogleMapsPinUrl } from '../../components/common/CarParkMap';
import { cutoffLabel, useRules } from '../../utils/rules';
import { CheckInDialog } from '../../components/booking/CheckInDialog';
import { bayPoint, distanceM } from '../../utils/geo';
import { campusMinutes, formatCountdown, formatDay, formatDuration, formatTime, formatTimeRange, referenceOf, VEHICLE_TYPE_LABEL } from '../../utils/format';

/** How long a check-out can be taken back (the server decides; this hides the button). */
const UNDO_MS = 2 * 60000;

const CHECKED_OUT_BY = {
  next_driver: 'by the next driver, who found the bay empty',
  staff: 'by campus staff',
  gate: 'at the gate',
  auto: 'automatically, at the end of the day',
};

/** How long after freeing the bay the pass still works as an exit pass. */
const EXIT_PASS_MINUTES = 30;

/** Metres from the bay at which a parked driver has clearly driven off. */
const LEFT_BAY_M = 200;

const EXTEND_OPTIONS = [15, 30, 60, 120];

function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** What the driver should do next, and whether each action is allowed now. */
export function passState(r, now = Date.now(), graceMinutes = 15) {
  const start = new Date(r.startTime).getTime();
  const end = new Date(r.endTime).getTime();
  const checkInOpens = start - graceMinutes * 60000;
  // Restarts when another car kept this driver waiting.
  const checkInCloses = Math.max(start, r.graceFrom ? new Date(r.graceFrom).getTime() : 0) + graceMinutes * 60000;
  return {
    canCheckIn: r.status === 'reserved' && now >= checkInOpens && now <= Math.min(checkInCloses, end),
    canCheckOut: r.status === 'occupied' || r.status === 'overstay',
    // Once per booking; after that it's up to staff.
    canExtend:
      !r.extendedAt && r.stayDecision !== 'leave' && (r.status === 'overstay' || (['reserved', 'occupied'].includes(r.status) && now < end)),
    canAskToStay: Boolean(r.extendedAt) && !r.stayRequestedAt && r.stayDecision !== 'leave' && ['occupied', 'overstay'].includes(r.status),
    canCancel: r.status === 'reserved' && now < start,
    checkInOpens,
    checkInCloses,
    start,
    end,
  };
}

export const ReservationPassPage = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(10000);

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendBy, setExtendBy] = useState(30);
  const rules = useRules();
  const [confirm, setConfirm] = useState(null); // 'cancel' | 'checkout'

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [seemsGone, setSeemsGone] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await api.getReservation(id));
    } catch (err) {
      setError(err);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(['reservation:changed'], load);

  // Drivers forget to check out. When location is already allowed, notice a parked
  // driver opening the app far from their bay. Never prompts for permission.
  const parkedId = ['occupied', 'overstay'].includes(data?.reservation?.status) ? data.reservation.id : null;
  const parkedBay = parkedId ? bayPoint(data.reservation.slot) : null;
  const bayLat = parkedBay?.lat;
  const bayLng = parkedBay?.lng;
  useEffect(() => {
    setSeemsGone(false);
    if (!parkedId || bayLat == null || !navigator.permissions?.query || !navigator.geolocation) return undefined;
    let cancelled = false;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((p) => {
        if (cancelled || p.state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            const away = distanceM({ lat: coords.latitude, lng: coords.longitude }, { lat: bayLat, lng: bayLng });
            if (!cancelled && coords.accuracy <= 100 && away > LEFT_BAY_M) setSeemsGone(true);
          },
          () => {},
          { timeout: 10000, maximumAge: 60000 }
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [parkedId, bayLat, bayLng]);

  // GPS can't tell a car leaving from a car parked, so this only adds a reminder.
  const [stillNear, setStillNear] = useState(false);
  useEffect(() => {
    setStillNear(false);
    if (confirm !== 'checkout' || bayLat == null || !navigator.permissions?.query || !navigator.geolocation) return undefined;
    let cancelled = false;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((p) => {
        if (cancelled || p.state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => {
            const away = distanceM({ lat: coords.latitude, lng: coords.longitude }, { lat: bayLat, lng: bayLng });
            if (!cancelled && coords.accuracy <= 25 && away <= 20) setStillNear(true);
          },
          () => {},
          { timeout: 8000, maximumAge: 5000, enableHighAccuracy: true }
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [confirm, bayLat, bayLng]);

  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      await fn();
      toast.success(success);
      setConfirm(null);
      setExtendOpen(false);
      await load();
    } catch (err) {
      // No status means the request never reached us: say so, and leave the dialog open to retry.
      toast.error(err.status ? err.message : 'No connection, so nothing has changed. Move somewhere with signal and try again.');
    } finally {
      setBusy(null);
    }
  };

  if (error && !data) {
    return (
      <div className="res-page">
        <PageHeader title="Parking pass" backTo="/my-reservations" backLabel="My bookings" />
        <ErrorState title={error.status === 404 ? 'Booking not found' : undefined} message={error.message} onRetry={error.status === 404 ? undefined : load} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="res-page" style={{ maxWidth: 560 }}>
        <Skeleton height="28px" width="40%" />
        <Skeleton height="420px" />
      </div>
    );
  }

  const r = data.reservation;
  const grace = data.rules?.gracePeriodMinutes ?? 15;
  const s = passState(r, now, grace);
  const zone = r.slot?.zone;
  const parked = ['occupied', 'overstay'].includes(r.status);
  const extendFits = (m) => s.end + m * 60000 > now && campusMinutes(s.end) + m <= rules.extensionCutoffMinutes;
  const extendChoice = extendFits(extendBy) ? extendBy : EXTEND_OPTIONS.find(extendFits) ?? null;
  const bayHasCoords = r.slot && r.slot.latitude != null && r.slot.longitude != null;
  const directionsTarget = bayHasCoords ? r.slot : zone;
  const live = ['reserved', 'occupied', 'overstay'].includes(r.status);

  // After freeing the bay, the same QR works as the exit pass for the gate guard.
  const leaving =
    r.status === 'expired' && r.checkedOutAt && !r.exitedAt && !['auto', 'next_driver'].includes(r.checkOutMethod) &&
    now - new Date(r.checkedOutAt).getTime() < EXIT_PASS_MINUTES * 60000;

  let headline = null;
  if (r.status === 'reserved') {
    headline =
      now < s.checkInOpens
        ? `Check-in opens ${formatCountdown(s.checkInOpens, now)} (${formatTime(s.checkInOpens)}).`
        : now <= s.checkInCloses
          ? `Check in by ${formatTime(s.checkInCloses)} or the slot is released.`
          : 'Check-in has closed. If you have just arrived, show your pass to the guard at the gate.';
  } else if (r.status === 'occupied') {
    headline = `You’re parked. Time ends ${formatCountdown(s.end, now)} at ${formatTime(s.end)}.`;
  } else if (r.status === 'overstay') {
    headline = `Your time ended at ${formatTime(s.end)}. Check out as soon as you leave: the next driver is waiting for this bay.`;
  }

  return (
    <div className="res-page" style={{ maxWidth: 620 }}>
      <PageHeader title="Parking pass" backTo="/my-reservations" backLabel="My bookings" />

      {params.get('new') && r.status === 'reserved' && (
        <Callout tone="success" title="You’re booked">
          Show this pass at the gate, or check in yourself when you arrive. We’ve also sent it to your notifications.
        </Callout>
      )}

      <article className="res-pass" aria-label={`Parking pass ${referenceOf(r)}`}>
        <div className="res-pass__stripe" aria-hidden="true" />
        <div className="res-pass__head">
          <div>
            <p className="res-text-xs res-text-muted">Slot</p>
            <p className="res-pass__bay">{r.slot?.slotNumber}</p>
            <p className="res-pass__zone">{zone?.name}</p>
          </div>
          <Badge status={r.status} />
        </div>
        <div className="res-pass__body">
          <dl className="res-dl">
            <div className="res-dl__row"><dt>Date</dt><dd>{formatDay(r.startTime)}</dd></div>
            <div className="res-dl__row"><dt>Time</dt><dd className="res-nums">{formatTimeRange(r.startTime, r.endTime)}</dd></div>
            <div className="res-dl__row"><dt>Duration</dt><dd>{formatDuration(r.startTime, r.endTime)}</dd></div>
            <div className="res-dl__row"><dt>Vehicle</dt><dd className="res-code">{r.vehicle?.plateNumber}</dd></div>
            <div className="res-dl__row"><dt>Type</dt><dd>{VEHICLE_TYPE_LABEL[r.vehicle?.type]}</dd></div>
          </dl>
          {(live || leaving) && (
            <div className="res-pass__qr">
              <QRCodeSvg value={passQr(r.referenceCode)} size={176} label={`QR code for booking ${r.referenceCode}`} />
            </div>
          )}
        </div>
        <div className="res-pass__tear" aria-hidden="true" />
        <div className="res-pass__foot">
          <div>
            <p className="res-text-xs res-text-muted">Reference</p>
            <p className="res-pass__ref">{referenceOf(r)}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            icon="copy"
            onClick={() =>
              navigator.clipboard
                ?.writeText(r.referenceCode)
                .then(() => toast.success('Reference copied.'))
                .catch(() => toast.error('Couldn’t copy. Select the code instead.'))
            }
          >
            Copy
          </Button>
        </div>
      </article>

      {leaving && (
        <Callout
          tone="success"
          title="Your bay is free. You can drive out now."
          action={
            r.checkOutMethod === 'self' && now - new Date(r.checkedOutAt).getTime() < UNDO_MS ? (
              <Button size="sm" variant="outline" isLoading={busy === 'undo'} onClick={() => run('undo', () => api.undoCheckOut(r.id), 'You’re still checked in.')}>
                Undo
              </Button>
            ) : undefined
          }
        >
          If there’s a guard at the gate, show this pass so they can record that you’ve left.
        </Callout>
      )}
      {seemsGone && (
        <Callout
          tone="warning"
          title="Have you left?"
          action={<Button size="sm" onClick={() => setConfirm('checkout')}>Check out</Button>}
        >
          You look far from bay {r.slot?.slotNumber}. If you took your vehicle, check out so someone else can park.
        </Callout>
      )}
      {r.checkedOutAt && (
        <section aria-label="Parking receipt">
          <h2 className="res-section-title">Receipt</h2>
          <dl className="res-dl">
            {r.checkedInAt && <div className="res-dl__row"><dt>Parked</dt><dd>{formatTime(r.checkedInAt)}</dd></div>}
            <div className="res-dl__row"><dt>Left the bay</dt><dd>{formatTime(r.checkedOutAt)} {CHECKED_OUT_BY[r.checkOutMethod] || ''}</dd></div>
            {r.exitedAt && <div className="res-dl__row"><dt>Left the campus lot</dt><dd>{formatTime(r.exitedAt)}</dd></div>}
            {r.checkedInAt && <div className="res-dl__row"><dt>Total stay</dt><dd>{new Date(r.checkedOutAt) - new Date(r.checkedInAt) < 60000 ? 'Under a minute' : formatDuration(r.checkedInAt, r.checkedOutAt)}</dd></div>}
          </dl>
        </section>
      )}

      {parked && r.stayDecision === 'leave' ? (
        <Callout tone="danger" title="Please move your car now">
          Parking staff asked you to leave.{r.stayNote ? ` ${r.stayNote}` : ''} Talk to them if there’s a problem.
        </Callout>
      ) : parked && r.stayRequestedAt ? (
        <Callout tone="info" title="Staff have your request">They’ll contact you by text or email about staying longer.</Callout>
      ) : parked && r.longStayAlertedAt ? (
        <Callout
          tone="warning"
          title="You’ve stayed well past your booking"
          action={<Button size="sm" variant="outline" onClick={() => setConfirm('stay')}>Tell staff why</Button>}
        >
          Parking staff will contact you by text or email. Please move your car or tell them why you need to stay.
        </Callout>
      ) : null}
      {headline && <Callout tone={r.status === 'reserved' && now > s.checkInCloses ? 'warning' : 'info'}>{headline}</Callout>}

      {live && (
        <div className="res-cluster">
          {s.canCheckIn && (
            <Button icon="check" onClick={() => setCheckInOpen(true)}>
              Check in
            </Button>
          )}
          {s.canCheckOut && (
            <Button icon="logout" onClick={() => setConfirm('checkout')}>
              Check out
            </Button>
          )}
          {s.canCheckIn && (
            <Button variant="outline" icon="warning" onClick={() => setConfirm('blocked')}>
              Someone’s in my bay
            </Button>
          )}
          {s.canExtend && (
            <Button variant="outline" icon="timer" onClick={() => setExtendOpen(true)}>
              Extend
            </Button>
          )}
          {s.canAskToStay && (
            <Button variant="outline" icon="timer" onClick={() => setConfirm('stay')}>
              Ask to stay longer
            </Button>
          )}
          {directionsTarget && (
            <a className="res-btn res-btn--outline" href={getGoogleMapsDirectionsUrl(directionsTarget, zone)} target="_blank" rel="noopener noreferrer">
              Directions
            </a>
          )}
          {bayHasCoords && (
            <a className="res-btn res-btn--ghost" href={getGoogleMapsPinUrl(r.slot)} target="_blank" rel="noopener noreferrer">
              {s.canCheckOut ? 'Find my car' : 'Show my bay'}
            </a>
          )}
          {s.canCancel && (
            <Button variant="ghost" onClick={() => setConfirm('cancel')} style={{ marginLeft: 'auto' }}>
              Cancel booking
            </Button>
          )}
        </div>
      )}

      {!live && (
        <div className="res-cluster">
          <Button onClick={() => navigate('/reserve')} icon="plus">
            Book again
          </Button>
          <Link to="/my-reservations" className="res-btn res-btn--outline">
            All bookings
          </Link>
        </div>
      )}

      <Modal
        isOpen={extendOpen}
        onClose={() => setExtendOpen(false)}
        maxWidth="sm"
        title="Extend your time"
        subtitle={`${r.status === 'overstay' ? 'Ended' : 'Currently ends'} at ${formatTime(r.endTime)}. You can extend once, until ${cutoffLabel(rules.extensionCutoffMinutes)} at the latest.`}
        footer={
          <>
            <Button variant="outline" onClick={() => setExtendOpen(false)}>Cancel</Button>
            <Button isLoading={busy === 'extend'} disabled={!extendChoice} onClick={() => run('extend', () => api.extendReservation(r.id, extendChoice), `Extended by ${extendChoice} minutes.`)}>
              {extendChoice ? `Extend to ${formatTime(s.end + extendChoice * 60000)}` : 'Extend'}
            </Button>
          </>
        }
      >
        {!extendChoice && (
          <Callout
            tone="warning"
            action={
              parked && !r.stayRequestedAt ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setExtendOpen(false);
                    setConfirm('stay');
                  }}
                >
                  Ask staff
                </Button>
              ) : undefined
            }
          >
            It’s too late to extend yourself. Parking staff can let you stay until {cutoffLabel(rules.campusCloseMinutes)}.
          </Callout>
        )}
        {r.status === 'reserved' && extendChoice && (
          <p className="res-text-sm" style={{ marginBottom: 'var(--space-3)' }}>
            Running late? Your bay is held for this much longer, and your end time moves too.
          </p>
        )}
        <div className="res-options" role="radiogroup" aria-label="Extend by" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          {EXTEND_OPTIONS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={extendChoice === m} disabled={!extendFits(m)} className="res-option" onClick={() => setExtendBy(m)}>
              <span className="res-option__title">{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`}</span>
            </button>
          ))}
        </div>
      </Modal>

      <ConfirmModal
        isOpen={confirm === 'cancel'}
        onClose={() => setConfirm(null)}
        onConfirm={() => run('cancel', () => api.cancelReservation(r.id), 'Booking cancelled. The slot is free for others.')}
        isLoading={busy === 'cancel'}
        variant="danger"
        title="Cancel this booking?"
        message={`Slot ${r.slot?.slotNumber} on ${formatDay(r.startTime)} is released straight away.`}
        confirmLabel="Cancel booking"
        cancelLabel="Keep it"
      />
      <ConfirmModal
        isOpen={confirm === 'checkout'}
        onClose={() => setConfirm(null)}
        onConfirm={() => run('checkout', () => api.checkOutReservation(r.id), 'Checked out. Drive safely.')}
        isLoading={busy === 'checkout'}
        title="Check out now?"
        message={`${stillNear ? 'You still look parked. Check out only if you’re leaving now. ' : ''}Do this as you drive out of bay ${r.slot?.slotNumber}. It becomes free for the next driver straight away, and your pass becomes your exit pass for the gate.`}
        confirmLabel="Check out"
      />
      <ConfirmModal
        isOpen={confirm === 'blocked'}
        onClose={() => setConfirm(null)}
        onConfirm={() => run('blocked', () => api.reportBayBlocked(r.id), 'You have a new bay. The guards have been told about the other car.')}
        isLoading={busy === 'blocked'}
        title="Is another car in your bay?"
        message={`We’ll move you to the nearest free bay and tell the guards about the car in ${r.slot?.slotNumber}.`}
        confirmLabel="Find me another bay"
      />
      <ConfirmModal
        isOpen={confirm === 'stay'}
        onClose={() => setConfirm(null)}
        onConfirm={(reason) => run('stay', () => api.requestStay(r.id, reason), 'Sent. Parking staff will contact you.')}
        isLoading={busy === 'stay'}
        title="Ask to stay longer"
        message={`Parking staff will decide, and may text or email you. Nobody can stay past ${cutoffLabel(rules.campusCloseMinutes)}, when campus closes.`}
        reasonLabel="Why, and until when?"
        reasonPlaceholder="e.g. My class ends at 7 PM"
        reasonRequired
        confirmLabel="Send to staff"
      />
      <CheckInDialog
        reservation={r}
        isOpen={checkInOpen && s.canCheckIn}
        onClose={() => setCheckInOpen(false)}
        onDone={async () => {
          setCheckInOpen(false);
          toast.success('Checked in. Enjoy your day.');
          await load();
        }}
      />
    </div>
  );
};
