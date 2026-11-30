import { useState, useEffect } from 'react';
import { Modal, Button, Badge, SelectField } from './UIComponents';
import { Icon } from './Icons';
import { userApi } from '../../services/api';

export function ModalContent({ kind, data, close, showToast, navigate }) {
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState("");
  const [arrivalOffsetMinutes, setArrivalOffsetMinutes] = useState(0); // 0 = now, 15, 30, 60
  const [durationMinutes, setDurationMinutes] = useState(60); // 15 mins min, default 60 mins
  const [customDurationMins, setCustomDurationMins] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [activeReservation, setActiveReservation] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      if (kind !== "reserve") return;

      try {
        const [vehRes, resRes] = await Promise.allSettled([
          userApi.getMyVehicles(),
          userApi.getMyReservations(),
        ]);

        if (!isMounted) return;

        if (vehRes.status === 'fulfilled' && vehRes.value?.vehicles) {
          setVehicles(vehRes.value.vehicles);
          const firstVerified = vehRes.value.vehicles.find(v => (v.verification_status || '').toLowerCase() === 'verified');
          if (firstVerified) {
            setSelectedVehicleId(String(firstVerified.id));
          } else if (vehRes.value.vehicles.length) {
            setSelectedVehicleId(String(vehRes.value.vehicles[0].id));
          }
        }

        if (resRes.status === 'fulfilled' && resRes.value?.reservations) {
          const active = resRes.value.reservations.find(r => ['reserved', 'occupied'].includes((r.status || '').toLowerCase()));
          if (active) {
            setActiveReservation(active);
          }
        }
      } catch (err) {
        console.error('Failed to load modal reservation context:', err);
      }
    }

    loadData();
    return () => { isMounted = false; };
  }, [kind]);

  if (kind === "reserve") {
    const verifiedVehicles = vehicles.filter(v => (v.verification_status || '').toLowerCase() === 'verified');

    // Compute times
    const effectiveDurationMinutes = durationMinutes === 'custom'
      ? Math.min(24 * 60, Math.max(15, parseInt(customDurationMins, 10) || 15))
      : parseInt(durationMinutes, 10);

    const now = new Date();
    const arrivalDate = new Date(now.getTime() + parseInt(arrivalOffsetMinutes, 10) * 60 * 1000);
    const leewayDeadline = new Date(arrivalDate.getTime() + 15 * 60 * 1000); // 15 mins leeway
    const departureDate = new Date(arrivalDate.getTime() + effectiveDurationMinutes * 60 * 1000);

    const handleConfirmReservation = async () => {
      if (activeReservation) {
        showToast?.("You already have an active reservation. Maximum 1 active reservation per user.", true);
        return;
      }

      if (!selectedVehicleId) {
        showToast?.("Please register and select a verified vehicle first.", true);
        return;
      }

      const chosenVehicle = vehicles.find(v => String(v.id) === String(selectedVehicleId));
      if (!chosenVehicle || (chosenVehicle.verification_status || '').toLowerCase() !== 'verified') {
        showToast?.("Only registered and verified vehicles can enter campus parking.", true);
        return;
      }

      if (effectiveDurationMinutes < 15) {
        showToast?.("Reservation duration must be at least 15 minutes.", true);
        return;
      }

      setSubmitting(true);
      try {
        // Resolve slot id from slot_code data
        const slotsRes = await userApi.getSlots();
        const matchedSlot = slotsRes?.slots?.find(s => s.slot_code === data || String(s.id) === String(data));
        const slotDbId = matchedSlot ? matchedSlot.id : (parseInt(data, 10) || 1);

        await userApi.createReservation({
          vehicle_id: parseInt(selectedVehicleId, 10),
          slot_id: slotDbId,
          start_time: arrivalDate.toISOString(),
          end_time: departureDate.toISOString(),
          parking_duration_minutes: effectiveDurationMinutes,
          leeway_minutes: 15,
        });

        window.dispatchEvent(new Event('reservationChange'));
        close();
        showToast?.(`Slot ${data || "A-01"} reserved! You have 15 mins leeway upon arrival.`);
        if (navigate) {
          window.setTimeout(() => navigate("/reservations"), 600);
        }
      } catch (err) {
        showToast?.(err.message || "Failed to create reservation", true);
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal
        title="Reserve Campus Parking Slot"
        subtitle="Specify arrival time, grace period, and parking duration."
        close={close}
      >
        <div className="reservation-summary">
          <span className="section-icon">
            <Icon name="parking" />
          </span>
          <div>
            <small>Target Slot</small>
            <strong>Slot {data || "A-01"}</strong>
          </div>
          <Badge status="available" />
        </div>

        {/* Spam Prevention Banner: 1 reservation per user */}
        {activeReservation && (
          <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#991b1b", padding: "12px 14px", borderRadius: "8px", marginBottom: "16px", fontSize: "0.85rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, marginBottom: "4px" }}>
              <i className="fa-solid fa-triangle-exclamation" />
              Active Reservation Already Exists (Anti-Spam)
            </div>
            <div>
              You currently have an active reservation for <strong>Slot {activeReservation.slot_code || activeReservation.slot_id}</strong> (Status: {activeReservation.status?.toUpperCase()}). To prevent slot hoarding and spam, each user is strictly limited to 1 active reservation at a time.
            </div>
            <button
              type="button"
              onClick={() => { close(); navigate && navigate("/reservations"); }}
              style={{ marginTop: "8px", background: "#b91c1c", color: "#fff", border: "none", padding: "5px 12px", borderRadius: "6px", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
            >
              Go to My Active Reservation &rarr;
            </button>
          </div>
        )}

        {/* Vehicle Selection: Only verified vehicles */}
        <div className="field">
          <label htmlFor="vehicle-select" style={{ display: 'block', marginBottom: '6px', fontSize: '0.88rem', fontWeight: 700 }}>
            Choose Verified Vehicle <span style={{ color: "#b91c1c" }}>*</span>
          </label>
          <select
            id="vehicle-select"
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            style={{ width: '100%', boxSizing: 'border-box' }}
            disabled={verifiedVehicles.length === 0}
          >
            {verifiedVehicles.map(v => (
              <option key={v.id} value={v.id}>
                {v.plate_number} &bull; {v.model || v.vehicle_type} &bull; VERIFIED
              </option>
            ))}
            {verifiedVehicles.length === 0 && (
              <option value="">No verified vehicle available</option>
            )}
          </select>
        </div>

        {verifiedVehicles.length === 0 && (
          <div style={{ background: "#fef3c7", border: "1px solid #fde68a", color: "#92400e", padding: "10px 14px", borderRadius: "8px", fontSize: "0.83rem", marginBottom: "14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <div>
              <strong>Only registered & verified vehicles can enter.</strong> Please add your vehicle and wait for admin approval.
            </div>
            <button
              type="button"
              onClick={() => { close(); navigate && navigate("/vehicles"); }}
              style={{ background: "#b45309", color: "#fff", border: "none", padding: "4px 10px", borderRadius: "6px", fontSize: "0.78rem", whiteSpace: "nowrap", cursor: "pointer", fontWeight: 600 }}
            >
              Register Vehicle
            </button>
          </div>
        )}

        {/* 1. Kailan ka pupunta (Arrival Time) */}
        <div className="field" style={{ marginTop: '12px' }}>
          <label htmlFor="arrival-select" style={{ display: 'block', marginBottom: '6px', fontSize: '0.88rem', fontWeight: 700 }}>
            <i className="fa-solid fa-car" style={{ color: "var(--primary, #b91c1c)", marginRight: "6px" }} />
            Arrival Time ("Kailan ka pupunta")
          </label>
          <select
            id="arrival-select"
            value={arrivalOffsetMinutes}
            onChange={(e) => setArrivalOffsetMinutes(e.target.value)}
            style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
          >
            <option value="0">Arriving Now (Immediate)</option>
            <option value="15">Arriving in 15 minutes</option>
            <option value="30">Arriving in 30 minutes</option>
            <option value="45">Arriving in 45 minutes</option>
            <option value="60">Arriving in 1 hour</option>
            <option value="120">Arriving in 2 hours</option>
          </select>
          <small style={{ color: '#475569', display: 'block', marginTop: '4px' }}>
            Expected Arrival: <strong>{arrivalDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
          </small>
        </div>

        {/* 2. Leeway Time Alert (Grace Period) */}
        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "10px 14px", borderRadius: "8px", margin: "12px 0", fontSize: "0.82rem", color: "#1e40af", lineHeight: 1.4 }}>
          <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
            <i className="fa-solid fa-hourglass-half" />
            15-Minute Leeway / Grace Period
          </div>
          <div>
            You have <strong>15 minutes grace period</strong> to arrive and click "Occupy Slot" (before <strong>{leewayDeadline.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>). If you do not show up, your reservation will be automatically forfeited & marked as <strong>Expired (No-Show)</strong>.
          </div>
        </div>

        {/* 3. Parking Duration (Iba ang duration sa reservation) */}
        <div className="field" style={{ marginTop: '12px' }}>
          <label htmlFor="duration-select" style={{ display: 'block', marginBottom: '6px', fontSize: '0.88rem', fontWeight: 700 }}>
            <i className="fa-solid fa-clock" style={{ color: "var(--primary, #b91c1c)", marginRight: "6px" }} />
            Parking Duration ("Gaano katagal magpa-park" - Min 15 mins)
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <select
              id="duration-select"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              style={{ flex: 1, padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              <option value="15">15 minutes (Quick Stop - Minimum)</option>
              <option value="30">30 minutes</option>
              <option value="60">1 hour (Standard Class)</option>
              <option value="120">2 hours</option>
              <option value="180">3 hours</option>
              <option value="240">4 hours (Half Day)</option>
              <option value="360">6 hours</option>
              <option value="480">8 hours (Full Class/Shift)</option>
              <option value="720">12 hours</option>
              <option value="1440">24 hours (Max Limit)</option>
              <option value="custom">Custom minutes...</option>
            </select>
            {durationMinutes === 'custom' && (
              <input
                type="number"
                min="15"
                max="1440"
                step="5"
                value={customDurationMins}
                onChange={(e) => {
                  const val = Math.min(1440, Math.max(15, parseInt(e.target.value, 10) || 15));
                  setCustomDurationMins(val);
                }}
                style={{ width: '100px', padding: '9px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                placeholder="15-1440m"
              />
            )}
          </div>
          <small style={{ color: '#475569', display: 'block', marginTop: '6px' }}>
            Expected Vacate Time: <strong>{departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong> ({effectiveDurationMinutes} minutes parked stay)
          </small>
        </div>

        <div className="modal-actions" style={{ marginTop: "20px" }}>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={submitting || verifiedVehicles.length === 0 || !!activeReservation}
            onClick={handleConfirmReservation}
          >
            {submitting ? 'Confirming...' : 'Confirm Reservation'}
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
