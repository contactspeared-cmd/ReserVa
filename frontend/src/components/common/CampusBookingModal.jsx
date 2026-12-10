import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Modal } from './Modal';
import { Button } from './Button';
import { DateTimePicker } from './DateTimePicker';
import { SlotGridCell } from './SlotGridCell';
import { Icon } from './Icon';
import { getGoogleMapsDirectionsUrl } from './CarParkMap';
import {
  parseOperatingHours,
  timeToMinutes,
  getDefaultStartTime,
  RESERVATION_CLOSE_CAP_MINUTES,
} from '../../utils/operatingHours';

export const CampusBookingModal = ({
  isOpen,
  zone,
  onClose,
  onReservationCreated,
}) => {
  const navigate = useNavigate();

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedTime, setSelectedTime] = useState('08:00');
  const [durationHours, setDurationHours] = useState(2);

  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(false);

  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [copiedDirections, setCopiedDirections] = useState(false);
  const [activeReservation, setActiveReservation] = useState(null);

  const computedEndTime = useMemo(() => {
    const [h, m] = selectedTime.split(':').map(Number);
    const endMinTotal = h * 60 + m + durationHours * 60;
    const endHour = String(Math.floor(endMinTotal / 60)).padStart(2, '0');
    const endMinute = String(endMinTotal % 60).padStart(2, '0');
    return `${endHour}:${endMinute}`;
  }, [selectedTime, durationHours]);

  useEffect(() => {
    if (!isOpen || !zone) return;

    setError(null);
    setConfirmedReservation(null);
    setCopiedDirections(false);
    setActiveReservation(null);
    setSelectedSlotId(null);

    const hours = parseOperatingHours(zone.operatingHours);
    const defaultStart = getDefaultStartTime(hours);
    setSelectedTime(defaultStart);

    const remainingMinutes =
      Math.min(timeToMinutes(hours.close), RESERVATION_CLOSE_CAP_MINUTES) - timeToMinutes(defaultStart);
    setDurationHours((prev) => Math.max(1, Math.min(prev, Math.floor(remainingMinutes / 60))));

    let cancelled = false;
    setIsLoadingVehicles(true);

    Promise.all([
      api.getMyVehicles(),
      typeof api.getMyReservations === 'function'
        ? api.getMyReservations().catch(() => ({ reservations: [] }))
        : Promise.resolve({ reservations: [] }),
    ])
      .then(([res, resvRes]) => {
        if (cancelled) return;
        setVehicles(res.vehicles);
        const verified = res.vehicles.filter((v) => v.verificationStatus === 'verified');
        setSelectedVehicleId(verified.length > 0 ? verified[0].id : null);

        const active = (resvRes?.reservations || []).find(
          (r) => r.status === 'reserved' || r.status === 'occupied'
        );
        setActiveReservation(active || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load vehicles.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingVehicles(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, zone]);

  useEffect(() => {
    if (!isOpen || !zone) return;

    let cancelled = false;
    setIsLoadingSlots(true);

    api
      .getSlots({
        zoneId: zone.id,
        date: selectedDate,
        startTime: selectedTime,
        endTime: computedEndTime,
        status: 'available',
        limit: 150,
      })
      .then((res) => {
        if (cancelled) return;
        const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);
        const filtered = res.data.filter((s) => {
          if (!selectedVehicle) return true;
          if (selectedVehicle.type === 'motorcycle') return s.vehicleType === 'motorcycle';
          return s.vehicleType === 'car' || s.vehicleType === 'pwd';
        });
        setAvailableSlots(filtered);
        setSelectedSlotId((prev) => {
          if (prev && filtered.some((s) => s.id === prev)) return prev;
          return filtered.length > 0 ? filtered[0].id : null;
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load available slots.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, zone, selectedDate, selectedTime, computedEndTime, selectedVehicleId, vehicles]);

  if (!zone) return null;

  const verifiedVehicles = vehicles.filter((v) => v.verificationStatus === 'verified');
  const selectedSlot = availableSlots.find((s) => s.id === selectedSlotId) || null;
  const operatingHours = parseOperatingHours(zone.operatingHours);

  const handleBook = async () => {
    if (!selectedVehicleId || !selectedSlotId) return;
    setError(null);

    const [startH, startM] = selectedTime.split(':').map(Number);
    const startTotalMin = startH * 60 + startM;
    const endTotalMin = startTotalMin + durationHours * 60;
    const openTotalMin = timeToMinutes(operatingHours.open);
    const closeTotalMin = Math.min(timeToMinutes(operatingHours.close), RESERVATION_CLOSE_CAP_MINUTES);

    if (startTotalMin < openTotalMin) {
      setError(`Reservations can only start after the zone opens at ${operatingHours.open}.`);
      return;
    }
    if (endTotalMin > closeTotalMin || startTotalMin >= closeTotalMin) {
      setError(`Reservations must stay within the zone operating hours (${operatingHours.open}–${operatingHours.close}).`);
      return;
    }

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (selectedDate === todayStr && startTotalMin < now.getHours() * 60 + now.getMinutes()) {
      setError('Start time cannot be in the past. Please choose a later time.');
      return;
    }

    setIsSubmitting(true);

    try {
      const windowStart = new Date(`${selectedDate}T${selectedTime}:00+08:00`);
      const windowEnd = new Date(`${selectedDate}T${computedEndTime}:00+08:00`);

      const res = await api.createReservation({
        vehicleId: selectedVehicleId,
        slotId: selectedSlotId,
        startTime: windowStart.toISOString(),
        endTime: windowEnd.toISOString(),
      });

      setConfirmedReservation(res.reservation);
      onReservationCreated?.(res.reservation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete reservation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={confirmedReservation ? 'Reservation Confirmed!' : `Book Parking — ${zone.name}`}
      subtitle={confirmedReservation ? zone.location : `${zone.location} · Hours: ${zone.operatingHours}`}
      maxWidth="lg"
      footer={
        confirmedReservation ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
            <Button
              variant="primary"
              icon="ticket"
              onClick={() => {
                onClose();
                navigate('/my-reservations');
              }}
            >
              View My Reservations
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              icon="check"
              isLoading={isSubmitting}
              disabled={!selectedVehicleId || !selectedSlotId || isLoadingVehicles || Boolean(activeReservation)}
              onClick={handleBook}
            >
              Confirm & Book Slot
            </Button>
          </>
        )
      }
    >
      {confirmedReservation ? (
        <div style={{ textAlign: 'center', padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ margin: '0 auto', display: 'flex', height: '48px', width: '48px', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: '#DCFCE7', color: '#15803D' }}>
            <Icon name="check" size={26} />
          </div>
          <div>
            <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 700, color: 'var(--color-text-muted)' }}>
              Reference Code
            </div>
            <div style={{ fontSize: '22px', fontFamily: 'monospace', fontWeight: 900, color: 'var(--color-primary)', marginTop: '4px' }}>
              {confirmedReservation.referenceCode || `RSV-${String(confirmedReservation.id).padStart(5, '0')}`}
            </div>
          </div>
          <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: '#FAFAFA', padding: '14px', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'left' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Campus Zone:</span>
              <span style={{ fontWeight: 700 }}>{zone.name}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Assigned Slot:</span>
              <span style={{ fontWeight: 800, color: 'var(--color-primary)' }}>
                {confirmedReservation.slot?.slotNumber || selectedSlot?.slotNumber}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Time Window:</span>
              <span style={{ fontWeight: 600 }}>
                {selectedDate} · {selectedTime} – {computedEndTime}
              </span>
            </div>
          </div>

          {(() => {
            const directionsUrl = getGoogleMapsDirectionsUrl(zone);
            return (
              <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: '#fff', padding: '14px', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Icon name="map" size={14} />
                  <span>Directions from your current location</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="res-btn res-btn--primary"
                    style={{ textDecoration: 'none', fontSize: '12px', padding: '8px 14px', minHeight: '36px' }}
                  >
                    Open Google Maps Directions
                  </a>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      navigator.clipboard?.writeText(directionsUrl);
                      setCopiedDirections(true);
                      setTimeout(() => setCopiedDirections(false), 2000);
                    }}
                  >
                    {copiedDirections ? 'Link Copied!' : 'Copy Directions Link'}
                  </Button>
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {activeReservation && (
            <div style={{ borderRadius: '10px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                <Icon name="warning" size={16} />
                <span>Active Reservation in Progress</span>
              </div>
              <span>
                You already have an active reservation ({activeReservation.referenceCode || `#${activeReservation.id}`}{activeReservation.vehicle?.plateNumber ? ` · ${activeReservation.vehicle.plateNumber}` : ''}). Only one vehicle can be used per reservation—complete or cancel it before booking again with this or another vehicle.
              </span>
              <div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onClose();
                    navigate('/my-reservations');
                  }}
                >
                  View or Cancel Active Reservation
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div style={{ borderRadius: '10px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="warning" size={16} />
              <span>{error}</span>
            </div>
          )}

          <div>
            <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text)', marginBottom: '8px' }}>
              1. Select Verified Vehicle
            </span>
            {isLoadingVehicles ? (
              <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Loading your vehicles...</div>
            ) : verifiedVehicles.length === 0 ? (
              <div style={{ borderRadius: '10px', border: '1px dashed var(--color-border)', padding: '14px', fontSize: '12px', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <span>You need a verified vehicle before booking a parking slot.</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    navigate('/vehicles');
                  }}
                >
                  Go to My Vehicles
                </Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {verifiedVehicles.map((v) => {
                  const isSelected = v.id === selectedVehicleId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVehicleId(v.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                        background: isSelected ? 'rgba(253, 236, 238, 0.4)' : '#fff',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'var(--color-text)',
                      }}
                    >
                      <Icon name={v.type === 'motorcycle' ? 'motorcycle' : 'car'} size={15} />
                      <span>{v.plateNumber}</span>
                      <span style={{ fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                        ({v.type})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <DateTimePicker
            label="2. Date & Time Window"
            selectedDate={selectedDate}
            startTime={selectedTime}
            durationHours={durationHours}
            operatingHours={operatingHours}
            onDateChange={setSelectedDate}
            onStartTimeChange={setSelectedTime}
            onDurationChange={setDurationHours}
          />

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text)' }}>
                3. Pick Available Slot ({availableSlots.length})
              </span>
              {selectedSlot && (
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>
                  Selected: {selectedSlot.slotNumber}
                </span>
              )}
            </div>

            {isLoadingSlots ? (
              <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                Checking available slots...
              </div>
            ) : availableSlots.length === 0 ? (
              <div style={{ borderRadius: '10px', border: '1px dashed var(--color-border)', padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                No compatible slots available for this time window. Try another time or duration.
              </div>
            ) : (
              <div style={{ borderRadius: '10px', border: '1px solid var(--color-border)', padding: '12px', maxHeight: '190px', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(68px, 1fr))', gap: '8px' }}>
                  {availableSlots.map((s) => (
                    <SlotGridCell
                      key={s.id}
                      slotNumber={s.slotNumber}
                      status="available"
                      vehicleType={s.vehicleType}
                      isSelected={selectedSlotId === s.id}
                      onClick={() => setSelectedSlotId(s.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
