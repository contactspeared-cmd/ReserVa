import { useState, useEffect } from 'react';
import { Modal, Button, Badge, SelectField } from './UIComponents';
import { Icon } from './Icons';
import { userApi } from '../../services/api';

export function ModalContent({ kind, data, close, showToast, navigate }) {
  const [mountTime] = useState(() => Date.now());
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [durationHours, setDurationHours] = useState(4);
  const [customHours, setCustomHours] = useState(4);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (kind === "reserve") {
      userApi.getMyVehicles().then(res => {
        if (isMounted && res?.vehicles) {
          setVehicles(res.vehicles);
          const firstVerified = res.vehicles.find(v => (v.verification_status || '').toLowerCase() === 'verified');
          if (firstVerified) {
            setSelectedVehicleId(String(firstVerified.id));
          } else if (res.vehicles.length) {
            setSelectedVehicleId(String(res.vehicles[0].id));
          }
        }
      }).catch(err => {
        console.error('Failed to load user vehicles:', err);
      });
    }
    return () => { isMounted = false; };
  }, [kind]);

  if (kind === "reserve") {
    const verifiedVehicles = vehicles.filter(v => (v.verification_status || '').toLowerCase() === 'verified');

    const handleConfirmReservation = async () => {
      if (!selectedVehicleId) {
        showToast?.("Please register and select a verified vehicle first.", true);
        return;
      }

      setSubmitting(true);
      try {
        // Resolve slot id from slot_code data
        const slotsRes = await userApi.getSlots();
        const matchedSlot = slotsRes?.slots?.find(s => s.slot_code === data || String(s.id) === String(data));
        const slotDbId = matchedSlot ? matchedSlot.id : (parseInt(data, 10) || 1);

        const hoursToUse = durationHours === 'custom'
          ? Math.min(24, Math.max(1, parseInt(customHours, 10) || 1))
          : Math.min(24, Math.max(1, parseInt(durationHours, 10) || 4));

        const now = new Date();
        const later = new Date(now.getTime() + hoursToUse * 60 * 60 * 1000);

        await userApi.createReservation({
          vehicle_id: parseInt(selectedVehicleId, 10),
          slot_id: slotDbId,
          start_time: now.toISOString(),
          end_time: later.toISOString(),
        });

        window.dispatchEvent(new Event('reservationChange'));
        close();
        showToast?.(`Slot ${data || "A-01"} reserved successfully in PostgreSQL.`);
        if (navigate) {
          window.setTimeout(() => navigate("/reservations"), 700);
        }
      } catch (err) {
        showToast?.(err.message || "Failed to create reservation", true);
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal
        title="Reserve parking slot"
        subtitle="Confirm the slot and choose a verified vehicle."
        close={close}
      >
        <div className="reservation-summary">
          <span className="section-icon">
            <Icon name="parking" />
          </span>
          <div>
            <small>Campus Parking Slot</small>
            <strong>Slot {data || "A-01"}</strong>
          </div>
          <Badge status="available" />
        </div>

        <div className="field">
          <label htmlFor="vehicle-select" style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 600 }}>
            Choose Verified Vehicle
          </label>
          <select
            id="vehicle-select"
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box' }}
          >
            {vehicles.map(v => (
              <option
                key={v.id}
                value={v.id}
                disabled={(v.verification_status || '').toLowerCase() !== 'verified'}
              >
                {v.plate_number} &bull; {v.model || v.vehicle_type} &bull; {(v.verification_status || 'Pending').toUpperCase()}
              </option>
            ))}
            {vehicles.length === 0 && (
              <option value="" disabled>No vehicles registered in database</option>
            )}
          </select>
        </div>

        <div className="field" style={{ marginTop: '12px' }}>
          <label htmlFor="duration-select" style={{ display: 'block', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 600 }}>
            Reservation Duration (Max 24 Hours)
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select
              id="duration-select"
              value={durationHours}
              onChange={(e) => setDurationHours(e.target.value)}
              style={{ flex: 1, padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              <option value="1">1 hour</option>
              <option value="2">2 hours</option>
              <option value="3">3 hours</option>
              <option value="4">4 hours (Standard)</option>
              <option value="6">6 hours</option>
              <option value="8">8 hours (Work / Class)</option>
              <option value="12">12 hours (Half day)</option>
              <option value="24">24 hours (Maximum limit)</option>
              <option value="custom">Custom hours...</option>
            </select>
            {durationHours === 'custom' && (
              <input
                type="number"
                min="1"
                max="24"
                value={customHours}
                onChange={(e) => {
                  const val = Math.min(24, Math.max(1, parseInt(e.target.value, 10) || 1));
                  setCustomHours(val);
                }}
                style={{ width: '90px', padding: '9px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                placeholder="1-24 hrs"
              />
            )}
          </div>
          <small style={{ color: '#64748b', display: 'block', marginTop: '6px' }}>
            Reservation expires: <strong>{new Date(mountTime + (durationHours === 'custom' ? (parseInt(customHours, 10) || 1) : parseInt(durationHours, 10) || 4) * 3600000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong> (Limit: up to 24 hrs)
          </small>
        </div>

        <div className="info-note">
          <Icon name="shield" size={17} />
          {verifiedVehicles.length > 0
            ? "Only verified vehicles can be used for reservations."
            : "No verified vehicles found. Please register a vehicle and wait for admin approval."}
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={submitting || verifiedVehicles.length === 0}
            onClick={handleConfirmReservation}
          >
            {submitting ? 'Reserving...' : 'Confirm reservation'}
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "cancel") {
    const handleCancelReservation = async () => {
      setSubmitting(true);
      try {
        await userApi.cancelReservation(data);
        window.dispatchEvent(new Event('reservationChange'));
        close();
        showToast?.("Reservation cancelled in PostgreSQL.");
        if (navigate) {
          window.location.reload();
        }
      } catch (err) {
        showToast?.(err.message || "Failed to cancel reservation", true);
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal
        title="Cancel this reservation?"
        subtitle="Your slot will become available to other campus users in PostgreSQL."
        close={close}
      >
        <div className="reservation-summary danger-summary">
          <span className="section-icon">
            <Icon name="parking" />
          </span>
          <div>
            <small>Active Booking</small>
            <strong>Reservation #{data}</strong>
          </div>
        </div>
        <p className="modal-copy">
          This action will update the booking status to cancelled. You can make a new reservation later if a slot is available.
        </p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Keep it
          </Button>
          <Button
            variant="danger"
            disabled={submitting}
            onClick={handleCancelReservation}
          >
            {submitting ? 'Cancelling...' : 'Cancel reservation'}
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "occupy") {
    const handleOccupy = async () => {
      setSubmitting(true);
      try {
        await userApi.occupyReservation(data);
        window.dispatchEvent(new Event('reservationChange'));
        close();
        showToast?.("Slot confirmed as Occupied.");
        if (navigate) {
          window.location.reload();
        }
      } catch (err) {
        showToast?.(err.message || "Failed to mark slot as occupied", true);
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal
        title="Confirm Slot Occupied"
        subtitle="Signify that you have arrived and parked your vehicle in the reserved slot."
        close={close}
      >
        <div className="reservation-summary" style={{ borderColor: '#86efac', background: '#f0fdf4' }}>
          <span className="section-icon" style={{ color: '#16a34a' }}>
            <Icon name="parking" />
          </span>
          <div>
            <small>Arrival Confirmation</small>
            <strong>Reservation #{data}</strong>
          </div>
        </div>
        <p className="modal-copy">
          Confirming occupation lets campus administration know that your vehicle is safely parked in this slot.
        </p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Not yet
          </Button>
          <Button
            disabled={submitting}
            onClick={handleOccupy}
          >
            {submitting ? 'Updating...' : "I'm Parked (Occupy Slot)"}
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "vacate") {
    const handleVacate = async () => {
      setSubmitting(true);
      try {
        await userApi.vacateReservation(data);
        window.dispatchEvent(new Event('reservationChange'));
        close();
        showToast?.("Slot vacated and marked available for new reservations.");
        if (navigate) {
          window.location.reload();
        }
      } catch (err) {
        showToast?.(err.message || "Failed to vacate slot", true);
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal
        title="Confirm Slot Vacated"
        subtitle="Signify that you have left the parking space so it becomes available for other campus members."
        close={close}
      >
        <div className="reservation-summary" style={{ borderColor: '#fca5a5', background: '#fff1f2' }}>
          <span className="section-icon" style={{ color: 'var(--primary, #b91c1c)' }}>
            <Icon name="parking" />
          </span>
          <div>
            <small>Departure Confirmation</small>
            <strong>Reservation #{data}</strong>
          </div>
        </div>
        <p className="modal-copy">
          Are you leaving the slot? This will finalize your reservation and immediately free up the slot for others.
        </p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Still parked
          </Button>
          <Button
            variant="danger"
            disabled={submitting}
            onClick={handleVacate}
          >
            {submitting ? 'Updating...' : "I've Left (Vacate Slot)"}
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "filters") {
    return (
      <Modal
        title="Filter parking slots"
        subtitle="Narrow results by parking details."
        close={close}
      >
        <SelectField
          label="Vehicle type"
          options={["All types", "Car", "Motorcycle", "Bicycle", "PWD"]}
        />
        <SelectField
          label="Status"
          options={["All statuses", "Available", "Reserved", "Occupied"]}
        />
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Clear all
          </Button>
          <Button onClick={close}>Show slots</Button>
        </div>
      </Modal>
    );
  }

  return null;
}
