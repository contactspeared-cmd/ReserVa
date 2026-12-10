import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { DateTimePicker } from '../../components/common/DateTimePicker';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { SlotGridCell } from '../../components/common/SlotGridCell';
import { Icon } from '../../components/common/Icon';
import { getGoogleMapsDirectionsUrl } from '../../components/common/CarParkMap';
import {
  parseOperatingHours,
  timeToMinutes,
  minutesToTime,
  formatTimeLabel,
  getDefaultStartTime,
  RESERVATION_CLOSE_CAP_MINUTES,
} from '../../utils/operatingHours';

export const ReserveFlowPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [slotsError, setSlotsError] = useState(null);
  const [slotsReloadKey, setSlotsReloadKey] = useState(0);

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || todayStr);
  const [selectedTime, setSelectedTime] = useState(searchParams.get('startTime') || getDefaultStartTime());
  const [durationHours, setDurationHours] = useState(() => {
    const requested = Number(searchParams.get('duration'));
    return Number.isFinite(requested) && requested >= 1 && requested <= 8 ? requested : 2;
  });

  const [preBookZoneId, setPreBookZoneId] = useState('any');
  const [myPreBookings, setMyPreBookings] = useState([]);
  const [isPreBooking, setIsPreBooking] = useState(false);
  const [preBookMessage, setPreBookMessage] = useState(null);
  const [preBookError, setPreBookError] = useState(null);

  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);

  const [zones, setZones] = useState([]);
  const [selectedZoneId, setSelectedZoneId] = useState(
    searchParams.get('zoneId') ? parseInt(searchParams.get('zoneId'), 10) : null
  );

  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState(
    searchParams.get('slotId') ? parseInt(searchParams.get('slotId'), 10) : null
  );

  const [confirmedReservation, setConfirmedReservation] = useState(null);
  const [activeReservation, setActiveReservation] = useState(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [vRes, zRes, rRes] = await Promise.all([
          api.getMyVehicles(),
          api.getZones(),
          typeof api.getMyReservations === 'function'
            ? api.getMyReservations().catch(() => ({ reservations: [] }))
            : Promise.resolve({ reservations: [] }),
        ]);
        setVehicles(vRes.vehicles);
        setZones(zRes.zones);
        const active = (rRes?.reservations || []).find(
          (r) => r.status === 'reserved' || r.status === 'occupied'
        );
        setActiveReservation(active || null);

        const verifiedVehicles = vRes.vehicles.filter((v) => v.verificationStatus === 'verified');
        if (verifiedVehicles.length > 0 && !selectedVehicleId) {
          setSelectedVehicleId(verifiedVehicles[0].id);
        }

        if (zRes.zones.length > 0 && !selectedZoneId) {
          setSelectedZoneId(zRes.zones[0].id);
        }
      } catch (err) {
        setError(err.message || 'Failed to load reservation data');
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    api
      .getMyPreBookings()
      .then((res) => setMyPreBookings(res.preBookings || []))
      .catch((err) => console.warn('Failed to load pre-bookings:', err.message));
  }, []);

  useEffect(() => {
    async function loadSlots() {
      if (!selectedZoneId || !selectedTime) return;
      try {
        setIsLoading(true);
        setSlotsError(null);
        const [startH, startM] = selectedTime.split(':').map(Number);
        const endTotalMin = startH * 60 + startM + durationHours * 60;
        const endH = String(Math.floor(endTotalMin / 60)).padStart(2, '0');
        const endM = String(endTotalMin % 60).padStart(2, '0');
        const endTimeStr = `${endH}:${endM}`;

        const res = await api.getSlots({
          zoneId: selectedZoneId,
          date: selectedDate,
          startTime: selectedTime,
          endTime: endTimeStr,
          status: 'available',
          limit: 150,
        });

        const selectedVeh = vehicles.find((v) => v.id === selectedVehicleId);
        const filtered = res.data.filter((s) => {
          if (!selectedVeh) return true;
          if (selectedVeh.type === 'motorcycle') return s.vehicleType === 'motorcycle';
          return s.vehicleType === 'car' || s.vehicleType === 'pwd';
        });

        setAvailableSlots(filtered);

        if (selectedSlotId && !filtered.some((s) => s.id === selectedSlotId)) {
          setSelectedSlotId(null);
        }
      } catch (err) {
        setAvailableSlots([]);
        setSlotsError(err.message || 'Failed to load available slots. Please try again.');
      } finally {
        setIsLoading(false);
      }
    }

    if (step >= 2) {
      loadSlots();
    }
  }, [step, selectedZoneId, selectedVehicleId, selectedDate, selectedTime, durationHours, slotsReloadKey]);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);
  const selectedZone = zones.find((z) => z.id === selectedZoneId);
  const selectedSlot = availableSlots.find((s) => s.id === selectedSlotId);
  const zoneOperatingHours = parseOperatingHours(selectedZone?.operatingHours);

  const [h, m] = (selectedTime || '').split(':').map(Number);
  const hasValidTime = Number.isFinite(h) && Number.isFinite(m);
  const computedEndTime = hasValidTime
    ? minutesToTime(h * 60 + m + durationHours * 60)
    : '--:--';

  const handleContinueToVehicle = () => {
    if (!selectedTime) {
      setError('Please set a start time for your reservation.');
      return;
    }

    const startTotalMin = h * 60 + m;
    const openMin = timeToMinutes(zoneOperatingHours.open);
    const closeMin = Math.min(
      timeToMinutes(zoneOperatingHours.close),
      RESERVATION_CLOSE_CAP_MINUTES
    );

    if (startTotalMin < openMin) {
      setError(
        `Reservations can only start after the zone opens at ${formatTimeLabel(zoneOperatingHours.open)}.`
      );
      return;
    }
    if (startTotalMin + durationHours * 60 > closeMin) {
      setError(
        `Reservations must end by ${formatTimeLabel(minutesToTime(closeMin))} within the zone operating hours (${zoneOperatingHours.open}–${zoneOperatingHours.close}).`
      );
      return;
    }
    if (selectedDate === todayStr) {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (startTotalMin < nowMin) {
        setError('Start time cannot be in the past. Please choose a later time.');
        return;
      }
    }
    setError(null);
    setStep(2);
  };

  const handleConfirmReservation = async () => {
    if (!selectedVehicleId || !selectedSlotId) return;

    if (activeReservation) {
      setError('You already have an active reservation. Complete or cancel it before booking another slot.');
      return;
    }

    const [startH, startM] = selectedTime.split(':').map(Number);
    const startTotalMin = startH * 60 + startM;
    if (startTotalMin >= 16 * 60 || startTotalMin + durationHours * 60 > 16 * 60) {
      setError('Reservations cannot extend beyond 4:00 PM (16:00) or overnight.');
      return;
    }

    setError(null);
    setIsLoading(true);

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
      setStep(5);
    } catch (err) {
      setError(err.message || 'Failed to complete reservation.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAutoAssign = () => {
    if (availableSlots.length > 0) {
      setSelectedSlotId(availableSlots[0].id);
    }
  };

  const handlePreBook = async () => {
    setPreBookMessage(null);
    setPreBookError(null);

    if (activeReservation) {
      setPreBookError('You already have an active reservation. Complete or cancel it before pre-booking another slot.');
      return;
    }
    if (!selectedVehicleId) {
      setPreBookError('Select a verified vehicle first.');
      return;
    }
    if (!selectedTime) {
      setPreBookError('Set a start time first.');
      return;
    }

    const start = new Date(`${selectedDate}T${selectedTime}:00+08:00`);
    const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);

    setIsPreBooking(true);
    try {
      const res = await api.createPreBooking({
        vehicleId: selectedVehicleId,
        zoneId: preBookZoneId === 'any' ? null : Number(preBookZoneId),
        startTime: start.toISOString(),
        endTime: end.toISOString(),
      });
      setPreBookMessage(res.message);
      if (res.preBooking) setMyPreBookings((prev) => [res.preBooking, ...prev]);
    } catch (err) {
      setPreBookError(err.message || 'Failed to create pre-booking.');
    } finally {
      setIsPreBooking(false);
    }
  };

  const handleCancelPreBook = async (preBookingId) => {
    setPreBookMessage(null);
    setPreBookError(null);
    try {
      await api.cancelPreBooking(preBookingId);
      setMyPreBookings((prev) =>
        prev.map((pb) => (pb.id === preBookingId ? { ...pb, status: 'cancelled' } : pb))
      );
      setPreBookMessage('Pre-booking cancelled.');
    } catch (err) {
      setPreBookError(err.message || 'Failed to cancel pre-booking.');
    }
  };

  const activePreBookings = myPreBookings.filter((pb) => ['waiting', 'notified'].includes(pb.status));

  return (
    <div style={{ maxWidth: '768px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {activeReservation && step < 5 && (
        <div role="alert" style={{ borderRadius: 'var(--radius-card)', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', color: 'var(--color-primary-dark)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
            <Icon name="warning" size={18} />
            <span>Active Reservation Limit Reached</span>
          </div>
          <span>
            You already have an active reservation ({activeReservation.referenceCode || `#${activeReservation.id}`}{activeReservation.vehicle?.plateNumber ? ` · ${activeReservation.vehicle.plateNumber}` : ''}). Only one vehicle can be used per reservation—complete or cancel it before rebooking with the same or a different vehicle.
          </span>
          <div>
            <Button variant="primary" onClick={() => navigate('/my-reservations')}>
              Manage My Reservations
            </Button>
          </div>
        </div>
      )}

      {step < 5 && (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '24px', boxShadow: 'var(--shadow-card)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>
              Reserve Parking Slot
            </h1>
            <span style={{ borderRadius: '999px', background: 'var(--color-primary-tint)', padding: '4px 12px', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>
              Step {step} of 4
            </span>
          </div>

          <div style={{ marginTop: '16px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {[
              '1. Date & Time',
              '2. Select Vehicle',
              '3. Pick Slot',
              '4. Review & Book',
            ].map((title, i) => (
              <div key={title} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div
                  style={{
                    height: '6px',
                    borderRadius: '999px',
                    transition: 'background 0.3s',
                    background: step > i + 1 ? '#059669' : step === i + 1 ? 'var(--color-primary)' : '#E4E4E7',
                  }}
                />
                <span style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: 'var(--color-text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {title}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div style={{ borderRadius: '12px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '16px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'flex-start', gap: '10px', boxShadow: 'var(--shadow-card)' }}>
          <div style={{ flexShrink: 0, marginTop: '2px' }}>
            <Icon name="warning" size={20} />
          </div>
          <div>
            <span style={{ fontWeight: 700 }}>Reservation Error</span>
            <p style={{ margin: '2px 0 0 0', lineHeight: 1.5 }}>{error}</p>
          </div>
        </div>
      )}

      {step === 1 && (
        <Card title="Step 1: Choose Parking Window" subtitle="Select your reservation date, start time, and parking duration">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', paddingTop: '8px' }}>
            <DateTimePicker
              selectedDate={selectedDate}
              startTime={selectedTime}
              durationHours={durationHours}
              operatingHours={zoneOperatingHours}
              onDateChange={setSelectedDate}
              onStartTimeChange={setSelectedTime}
              onDurationChange={setDurationHours}
            />

            <div style={{ borderRadius: '12px', background: '#FAFAFA', padding: '16px', border: '1px solid #F4F4F5', fontSize: '12px', color: '#52525B', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ color: 'var(--color-text-muted)', display: 'block' }}>Calculated Parking Duration:</span>
                <span style={{ fontWeight: 800, color: 'var(--color-text)', fontSize: '14px' }}>
                  {selectedTime} – {computedEndTime} ({durationHours} hours)
                </span>
              </div>
              <Badge status="Available" />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '12px' }}>
              <Button
                variant="primary"
                icon="arrow"
                iconPosition="right"
                disabled={!!activeReservation}
                onClick={handleContinueToVehicle}
              >
                Continue to Vehicle Selection
              </Button>
            </div>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="Step 2: Choose Registered Vehicle" subtitle="Select which of your verified campus vehicles you will be parking">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '8px' }}>
            {vehicles.length === 0 ? (
              <div style={{ borderRadius: '12px', border: '1px dashed var(--color-border)', padding: '32px', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', color: 'var(--color-border)' }}>
                  <Icon name="car" size={32} />
                </div>
                <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#27272A', margin: 0 }}>No Vehicles Registered</h3>
                <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', margin: '4px 0 16px' }}>
                  You must register a vehicle and upload its OR/CR document before booking a parking slot.
                </p>
                <Link to="/vehicles" style={{ textDecoration: 'none' }}>
                  <Button variant="primary" icon="plus" size="sm">
                    Go to My Vehicles
                  </Button>
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {vehicles.map((v) => {
                  const isVerified = v.verificationStatus === 'verified';
                  const isSelected = selectedVehicleId === v.id;

                  return (
                    <div
                      key={v.id}
                      onClick={() => isVerified && setSelectedVehicleId(v.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '16px',
                        borderRadius: '12px',
                        border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                        background: !isVerified ? 'rgba(250, 250, 250, 0.6)' : isSelected ? 'rgba(253, 236, 238, 0.4)' : '#fff',
                        opacity: !isVerified ? 0.6 : 1,
                        cursor: !isVerified ? 'not-allowed' : 'pointer',
                        transition: 'border-color 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ display: 'flex', height: '40px', width: '40px', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', background: '#F4F4F5', color: '#3F3F46' }}>
                          <Icon name={v.type === 'motorcycle' ? 'motorcycle' : 'car'} size={20} />
                        </div>
                        <div>
                          <span style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-text)', display: 'block' }}>
                            {v.plateNumber}
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                            {v.type} {v.make ? `· ${v.make}` : ''} {v.model ? v.model : ''}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Badge
                          status={
                            isVerified
                              ? 'Verified'
                              : v.verificationStatus === 'rejected'
                              ? 'Rejected'
                              : 'Pending'
                          }
                        />
                        {isVerified && (
                          <div
                            style={{
                              height: '20px',
                              width: '20px',
                              borderRadius: '50%',
                              border: isSelected ? '1px solid var(--color-primary)' : '1px solid var(--color-border)',
                              background: isSelected ? 'var(--color-primary)' : 'transparent',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isSelected && <Icon name="check" size={12} />}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid #F4F4F5' }}>
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                variant="primary"
                icon="arrow"
                iconPosition="right"
                disabled={!selectedVehicle || selectedVehicle.verificationStatus !== 'verified' || !!activeReservation}
                onClick={() => setStep(3)}
              >
                Proceed to Slot Selection
              </Button>
            </div>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title="Step 3: Select Zone & Parking Slot" subtitle="Choose your campus zone and tap on an available slot cell">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
              {zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZoneId(z.id)}
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    textAlign: 'left',
                    userSelect: 'none',
                    cursor: 'pointer',
                    border: selectedZoneId === z.id ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                    background: selectedZoneId === z.id ? 'rgba(253, 236, 238, 0.3)' : '#fff',
                    transition: 'border-color 0.2s',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-text)', display: 'block' }}>{z.name}</span>
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', display: 'block', marginTop: '2px' }}>{z.location}</span>
                  <span style={{ fontSize: '11px', color: '#A1A1AA', marginTop: '8px', display: 'block' }}>
                    Hours: {z.operatingHours}
                  </span>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #F4F4F5', paddingTop: '12px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {availableSlots.length} Compatible Slots Available
              </span>
              <Button
                variant="secondary"
                size="sm"
                icon="check"
                disabled={availableSlots.length === 0}
                onClick={handleAutoAssign}
              >
                Auto-Assign Best Slot
              </Button>
            </div>

            {slotsError && (
              <div role="alert" style={{ borderRadius: '12px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Icon name="warning" size={16} />
                  <span>{slotsError}</span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSlotsReloadKey((k) => k + 1)}
                >
                  Retry
                </Button>
              </div>
            )}

            {isLoading ? (
              <div style={{ padding: '32px', textAlign: 'center' }}>
                <span style={{ display: 'inline-block', width: 24, height: 24, border: '2px solid var(--color-border)', borderTopColor: 'var(--color-primary)', borderRadius: '50%', animation: 'res-spin 0.7s linear infinite' }} />
              </div>
            ) : availableSlots.length === 0 ? (
              <div style={{ borderRadius: '12px', border: '1px dashed var(--color-border)', padding: '32px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                No available slots matching your vehicle type ({selectedVehicle?.type}) for this time window in this zone. Please select another zone or time window.
              </div>
            ) : (
              <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', padding: '16px', maxHeight: '256px', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: '8px' }}>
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

            {selectedSlot && (
              <div style={{ borderRadius: '12px', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '12px', fontSize: '12px', color: '#14532D', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>
                  Selected Slot: <strong style={{ fontWeight: 800 }}>{selectedSlot.slotNumber}</strong> ({selectedSlot.vehicleType})
                </span>
                <Icon name="check" size={16} />
              </div>
            )}

            <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: '#FAFAFA', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <div style={{ color: 'var(--color-primary)', marginTop: '2px' }}>
                  <Icon name="bell" size={18} />
                </div>
                <div>
                  <span style={{ display: 'block', fontWeight: 800, fontSize: '13px', color: 'var(--color-text)' }}>
                    All slots full? Pre-book the next one.
                  </span>
                  <span style={{ display: 'block', fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                    Join the waitlist for your chosen window and vehicle. We&apos;ll notify you when a matching slot opens up.
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <select
                  className="res-select-field"
                  style={{ maxWidth: '220px' }}
                  aria-label="Preferred zone for pre-booking"
                  value={preBookZoneId}
                  onChange={(e) => setPreBookZoneId(e.target.value)}
                >
                  <option value="any">Any Zone</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
                <Button variant="secondary" icon="bell" isLoading={isPreBooking} disabled={!!activeReservation} onClick={handlePreBook}>
                  Pre-book Next Available Slot
                </Button>
              </div>

              {preBookMessage && (
                <div style={{ borderRadius: '8px', border: '1px solid var(--color-status-available-border)', background: 'var(--color-status-available-bg)', color: 'var(--color-status-available)', padding: '10px 12px', fontSize: '12px', fontWeight: 600 }}>
                  {preBookMessage}
                </div>
              )}
              {preBookError && (
                <div role="alert" style={{ borderRadius: '8px', border: '1px solid var(--color-status-rejected-border)', background: 'var(--color-status-rejected-bg)', color: 'var(--color-status-rejected)', padding: '10px 12px', fontSize: '12px', fontWeight: 600 }}>
                  {preBookError}
                </div>
              )}

              {activePreBookings.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>
                    Active pre-bookings
                  </span>
                  {activePreBookings.map((pb) => (
                    <div
                      key={pb.id}
                      style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', padding: '10px 12px', fontSize: '12px' }}
                    >
                      <span style={{ color: 'var(--color-text)' }}>
                        <strong>{pb.vehicle?.plateNumber}</strong> · {pb.zone?.name || 'Any zone'} ·{' '}
                        {new Date(pb.startTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        {' – '}
                        {new Date(pb.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: pb.status === 'notified' ? 'var(--color-status-available)' : 'var(--color-status-pending)' }}>
                          {pb.status === 'notified' ? 'Slot available!' : 'Waiting'}
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => handleCancelPreBook(pb.id)}>
                          Cancel
                        </Button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid #F4F4F5' }}>
              <Button variant="secondary" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button
                variant="primary"
                icon="arrow"
                iconPosition="right"
                disabled={!selectedSlotId || !!activeReservation}
                onClick={() => setStep(4)}
              >
                Review Reservation
              </Button>
            </div>
          </div>
        </Card>
      )}

      {step === 4 && (
        <Card title="Step 4: Review & Confirm Reservation" subtitle="Please verify your booking details before confirming">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '8px' }}>
            <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#FAFAFA', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid #E4E4E7' }}>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Campus Parking Zone:</span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)' }}>{selectedZone?.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid #E4E4E7' }}>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Designated Slot:</span>
                <span style={{ fontSize: '16px', fontWeight: 900, color: 'var(--color-primary)' }}>{selectedSlot?.slotNumber}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid #E4E4E7' }}>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Date & Time Window:</span>
                <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text)' }}>
                  {selectedDate} · {selectedTime} – {computedEndTime} ({durationHours}h)
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '8px', borderBottom: '1px solid #E4E4E7' }}>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Vehicle:</span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-text)' }}>
                  {selectedVehicle?.plateNumber} ({selectedVehicle?.make} {selectedVehicle?.model})
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>Reserved for:</span>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#3F3F46' }}>{user?.fullName} ({user?.memberType})</span>
              </div>
            </div>

            <div style={{ borderRadius: '12px', border: '1px solid #FDE68A', background: 'rgba(254, 243, 199, 0.6)', padding: '16px', fontSize: '12px', color: '#78350F', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Icon name="clock" size={16} />
                15-Minute Arrival Grace Period
              </div>
              <p style={{ lineHeight: 1.5, margin: 0 }}>
                Per university parking policy, you must arrive within 15 minutes of your scheduled start time ({selectedTime}). Unclaimed slots are automatically expired and released.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid #F4F4F5' }}>
              <Button variant="secondary" onClick={() => setStep(3)}>
                Back
              </Button>
              <Button
                variant="primary"
                icon="check"
                isLoading={isLoading}
                disabled={!!activeReservation}
                onClick={handleConfirmReservation}
              >
                Confirm & Book Slot
              </Button>
            </div>
          </div>
        </Card>
      )}

      {step === 5 && confirmedReservation && (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 16px' }}>
            <div style={{ margin: '0 auto 16px', display: 'flex', height: '56px', width: '56px', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: '#DCFCE7', color: '#15803D' }}>
              <Icon name="check" size={32} />
            </div>

            <h2 style={{ fontSize: '24px', fontWeight: 900, color: 'var(--color-text)', margin: 0 }}>Reservation Confirmed!</h2>
            <p style={{ marginTop: '4px', fontSize: '12px', color: 'var(--color-text-muted)' }}>
              Your parking space has been successfully booked.
            </p>

            <div style={{ margin: '24px auto 0', maxWidth: '384px', borderRadius: 'var(--radius-card)', border: '2px dashed var(--color-border)', background: '#FAFAFA', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <span style={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>
                  Reservation Reference Code
                </span>
                <div style={{ marginTop: '4px', fontSize: '24px', fontFamily: 'monospace', fontWeight: 900, color: 'var(--color-primary)' }}>
                  {confirmedReservation.referenceCode || `RSV-${String(confirmedReservation.id).padStart(5, '0')}`}
                </div>
              </div>

              <div style={{ margin: '0 auto', width: '144px', height: '144px', background: '#fff', padding: '8px', border: '1px solid var(--color-border)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg style={{ width: '100%', height: '100%', color: '#27272A' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="8" height="8" rx="1"/>
                  <rect x="14" y="2" width="8" height="8" rx="1"/>
                  <rect x="2" y="14" width="8" height="8" rx="1"/>
                  <rect x="5" y="5" width="2" height="2" fill="currentColor"/>
                  <rect x="17" y="5" width="2" height="2" fill="currentColor"/>
                  <rect x="5" y="17" width="2" height="2" fill="currentColor"/>
                  <path d="M14 14h2v2h-2zM18 14h2v4h-2zM14 18h4v2h-4z"/>
                </svg>
              </div>

              <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', borderTop: '1px solid var(--color-border)', paddingTop: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Zone:</span>
                  <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>
                    {confirmedReservation.slot?.zone?.name || 'Campus Parking'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Slot:</span>
                  <span style={{ fontWeight: 900, color: 'var(--color-primary)' }}>
                    {confirmedReservation.slot?.slotNumber}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Plate:</span>
                  <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>
                    {confirmedReservation.vehicle?.plateNumber}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}>Time Window:</span>
                  <span style={{ fontWeight: 500, color: '#3F3F46' }}>
                    {new Date(confirmedReservation.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(confirmedReservation.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {(() => {
                const bookedZone = confirmedReservation.slot?.zone || selectedZoneObj;
                if (!bookedZone) return null;
                const directionsUrl = getGoogleMapsDirectionsUrl(bookedZone);
                return (
                  <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--color-border)', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
                      Google Maps Directions (From Current Location)
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="res-btn res-btn--outline"
                        style={{ textDecoration: 'none', fontSize: '12px', padding: '6px 12px', minHeight: '34px' }}
                      >
                        Get Directions to {bookedZone.name}
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => navigator.clipboard?.writeText(directionsUrl)}
                      >
                        Copy Link
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div style={{ marginTop: '32px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
              <Button
                variant="primary"
                icon="ticket"
                onClick={() => navigate('/my-reservations')}
              >
                View My Reservations
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate('/zones')}
              >
                Back to Campus Zones
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
