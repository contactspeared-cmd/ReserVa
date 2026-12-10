import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Callout } from '../common/Callout';
import { QrScanner } from '../console/QrScanner';
import { api } from '../../services/api';
import { useLiveLocation } from '../../hooks/useLiveLocation';
import { useRules } from '../../utils/rules';
import { bayPoint, bearing, compassWord, distanceM } from '../../utils/geo';

/**
 * Guides a driver to their bay with live distance and direction, then checks
 * them in: GPS places them at the lot, the bay's sticker proves the exact bay.
 */
export function CheckInDialog({ reservation, isOpen, onClose, onDone }) {
  const rules = useRules();
  const { position, error: locationError } = useLiveLocation(isOpen);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setScanning(false);
      setError(null);
    }
  }, [isOpen]);

  const slot = reservation.slot;
  const bay = bayPoint(slot);
  const away = position && bay ? distanceM(position, bay) : null;
  const near = Boolean(position) && (away === null || away <= rules.checkInRadiusM + Math.min(position.accuracy, 20));

  const submit = async (bayToken) => {
    setScanning(false);
    setBusy(true);
    setError(null);
    try {
      await api.checkInReservation(reservation.id, { position, ...(bayToken ? { bayToken } : {}) });
      await onDone();
    } catch (err) {
      setError(err.message);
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
          {!scanning && (
            <Button
              icon={rules.requireBayQr ? 'camera' : 'check'}
              isLoading={busy}
              disabled={!near || busy}
              onClick={() => (rules.requireBayQr ? setScanning(true) : submit())}
            >
              {rules.requireBayQr ? 'Scan bay sticker' : 'I’m parked, check in'}
            </Button>
          )}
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
                ? rules.requireBayQr
                  ? `Park in bay ${slot?.slotNumber}, then scan the sticker on it.`
                  : `Park in bay ${slot?.slotNumber}, then check in.`
                : `Head ${compassWord(bearing(position, bay))} to bay ${slot?.slotNumber}.`}{' '}
              Accurate to about {Math.round(position.accuracy)} m.
            </p>
          </div>
        )}
        {scanning && <QrScanner onScan={submit} onClose={() => setScanning(false)} />}
        {error && <Callout tone="danger">{error}</Callout>}
        <p className="res-text-sm res-text-muted">
          Trouble checking in? Show your pass to the guard and they can check you in.
        </p>
      </div>
    </Modal>
  );
}
