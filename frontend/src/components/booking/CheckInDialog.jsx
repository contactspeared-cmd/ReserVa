import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Callout } from '../common/Callout';
import { api } from '../../services/api';
import { useLiveLocation } from '../../hooks/useLiveLocation';
import { useRules } from '../../utils/rules';
import { bayPoint, bearing, compassWord, distanceM } from '../../utils/geo';

/**
 * Guides a driver to their bay with live distance and direction, and lets them
 * check in once their phone is close enough to it.
 */
export function CheckInDialog({ reservation, isOpen, onClose, onDone }) {
  const rules = useRules();
  const { position, error: locationError } = useLiveLocation(isOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) setError(null);
  }, [isOpen]);

  const slot = reservation.slot;
  const bay = bayPoint(slot);
  const away = position && bay ? distanceM(position, bay) : null;
  const near = Boolean(position) && (away === null || away <= rules.checkInRadiusM + Math.min(position.accuracy, 20));

  const submit = async (send = api.checkInReservation) => {
    setBusy(true);
    setError(null);
    try {
      await send(reservation.id, { position });
      await onDone();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm"
      title={`Check in at bay ${slot?.slotNumber}`}
      subtitle="Your location is only used while this window is open."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button icon="check" isLoading={busy} disabled={!near || busy} onClick={() => submit()}>
            I’m parked, check in
          </Button>
        </>
      }
    >
      <div className="res-stack res-stack--sm">
        {locationError ? (
          <Callout tone="warning" title="Location needed">{locationError}</Callout>
        ) : !position ? (
          <p role="status">Finding your location…</p>
        ) : (
          <div role="status">
            <p className="res-option__figure res-nums">{near ? 'You’re here' : `${Math.round(away)} m away`}</p>
            <p className="res-text-sm res-text-muted">
              {near
                ? `Park in bay ${slot?.slotNumber}, then check in.`
                : `Head ${compassWord(bearing(position, bay))} to bay ${slot?.slotNumber}.`}{' '}
              Accurate to about {Math.round(position.accuracy)} m.
            </p>
          </div>
        )}
        {error && (
          <Callout
            tone="danger"
            action={
              error.code === 'BAY_STILL_OCCUPIED' ? (
                <Button size="sm" variant="outline" isLoading={busy} onClick={() => submit(api.reportBayEmpty)}>
                  The bay is empty
                </Button>
              ) : undefined
            }
          >
            {error.code === 'BAY_STILL_OCCUPIED'
              ? 'The last driver hasn’t checked out. If their car has gone, tell us and we’ll check you in. If it’s still there, close this and choose “Someone’s in my bay”.'
              : error.message}
          </Callout>
        )}
        <p className="res-text-sm res-text-muted">
          Trouble checking in? Show your pass to the guard and they can check you in.
        </p>
      </div>
    </Modal>
  );
}
