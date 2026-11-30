import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { api, Vehicle, Zone, Slot, Reservation } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { DateTimePicker } from '../../components/common/DateTimePicker';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { SlotGridCell } from '../../components/common/SlotGridCell';
import { Icon } from '../../components/common/Icon';

export const ReserveFlowPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form selections
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedTime, setSelectedTime] = useState('08:00');
  const [durationHours, setDurationHours] = useState(2);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);

  const [zones, setZones] = useState<Zone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<number | null>(
    searchParams.get('zoneId') ? parseInt(searchParams.get('zoneId')!, 10) : null
  );

  const [availableSlots, setAvailableSlots] = useState<Slot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(
    searchParams.get('slotId') ? parseInt(searchParams.get('slotId')!, 10) : null
  );

  const [confirmedReservation, setConfirmedReservation] = useState<Reservation | null>(null);

  // Load vehicles and zones
  useEffect(() => {
    async function loadData() {
      try {
        const [vRes, zRes] = await Promise.all([api.getMyVehicles(), api.getZones()]);
        setVehicles(vRes.vehicles);
        setZones(zRes.zones);

        // Pre-select first verified vehicle if available
        const verifiedVehicles = vRes.vehicles.filter((v) => v.verificationStatus === 'verified');
        if (verifiedVehicles.length > 0 && !selectedVehicleId) {
          setSelectedVehicleId(verifiedVehicles[0].id);
        }

        // Pre-select first zone if none selected
        if (zRes.zones.length > 0 && !selectedZoneId) {
          setSelectedZoneId(zRes.zones[0].id);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load reservation data');
      }
    }
    loadData();
  }, []);

  // Fetch slots whenever zone, vehicle, date, time, or duration changes
  useEffect(() => {
    async function loadSlots() {
      if (!selectedZoneId) return;
      try {
        setIsLoading(true);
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

        // Filter compatible with selected vehicle type
        const selectedVeh = vehicles.find((v) => v.id === selectedVehicleId);
        const filtered = res.data.filter((s) => {
          if (!selectedVeh) return true;
          if (selectedVeh.type === 'motorcycle') return s.vehicleType === 'motorcycle';
          return s.vehicleType === 'car' || s.vehicleType === 'pwd';
        });

        setAvailableSlots(filtered);

        // If previously selected slot is not in available list, reset it
        if (selectedSlotId && !filtered.some((s) => s.id === selectedSlotId)) {
          setSelectedSlotId(null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }

    if (step >= 2) {
      loadSlots();
    }
  }, [step, selectedZoneId, selectedVehicleId, selectedDate, selectedTime, durationHours]);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);
  const selectedZone = zones.find((z) => z.id === selectedZoneId);
  const selectedSlot = availableSlots.find((s) => s.id === selectedSlotId);

  // Compute calculated window
  const [h, m] = selectedTime.split(':').map(Number);
  const endMinTotal = h * 60 + m + durationHours * 60;
  const endHour = String(Math.floor(endMinTotal / 60)).padStart(2, '0');
  const endMinute = String(endMinTotal % 60).padStart(2, '0');
  const computedEndTime = `${endHour}:${endMinute}`;

  const handleConfirmReservation = async () => {
    if (!selectedVehicleId || !selectedSlotId) return;

    setError(null);
    setIsLoading(true);

    try {
      const windowStart = new Date(`${selectedDate}T${selectedTime}:00`);
      const windowEnd = new Date(`${selectedDate}T${computedEndTime}:00`);

      const res = await api.createReservation({
        vehicleId: selectedVehicleId,
        slotId: selectedSlotId,
        startTime: windowStart.toISOString(),
        endTime: windowEnd.toISOString(),
      });

      setConfirmedReservation(res.reservation);
      setStep(5); // Confirmation screen
    } catch (err: any) {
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Step Header */}
      {step < 5 && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-tight text-zinc-900">
              Reserve Parking Slot
            </h1>
            <span className="rounded-full bg-[#FDECEE] px-3 py-1 text-xs font-bold text-[#A6192E]">
              Step {step} of 4
            </span>
          </div>

          {/* Progress Indicators */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              '1. Date & Time',
              '2. Select Vehicle',
              '3. Pick Slot',
              '4. Review & Book',
            ].map((title, i) => (
              <div key={title} className="space-y-1.5">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    step > i + 1
                      ? 'bg-emerald-600'
                      : step === i + 1
                      ? 'bg-[#A6192E]'
                      : 'bg-zinc-200'
                  }`}
                />
                <span className="block text-[10px] font-semibold text-zinc-500 truncate">
                  {title}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#EBC5CB] bg-[#FDECEE] p-4 text-xs text-[#7A1020] flex items-start gap-2.5 shadow-xs">
          <Icon name="warning" className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Reservation Error</span>
            <p className="mt-0.5 leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {/* STEP 1: Date & Time */}
      {step === 1 && (
        <Card title="Step 1: Choose Parking Window" subtitle="Select your reservation date, start time, and parking duration">
          <div className="space-y-5 pt-2">
            <DateTimePicker
              selectedDate={selectedDate}
              startTime={selectedTime}
              durationHours={durationHours}
              onDateChange={setSelectedDate}
              onStartTimeChange={setSelectedTime}
              onDurationChange={setDurationHours}
            />

            <div className="rounded-xl bg-zinc-50 p-4 border border-zinc-100 text-xs text-zinc-600 flex items-center justify-between">
              <div>
                <span className="text-zinc-400 block">Calculated Parking Duration:</span>
                <span className="font-extrabold text-zinc-900 text-sm">
                  {selectedTime} – {computedEndTime} ({durationHours} hours)
                </span>
              </div>
              <Badge status="Available" />
            </div>

            <div className="flex justify-end pt-3">
              <Button
                variant="primary"
                icon="arrow"
                iconPosition="right"
                onClick={() => setStep(2)}
              >
                Continue to Vehicle Selection
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* STEP 2: Vehicle Selection */}
      {step === 2 && (
        <Card title="Step 2: Choose Registered Vehicle" subtitle="Select which of your verified campus vehicles you will be parking">
          <div className="space-y-4 pt-2">
            {vehicles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center">
                <Icon name="car" className="mx-auto h-8 w-8 text-zinc-400 mb-2" />
                <h3 className="text-sm font-bold text-zinc-800">No Vehicles Registered</h3>
                <p className="text-xs text-zinc-500 mt-1 mb-4">
                  You must register a vehicle and upload its OR/CR document before booking a parking slot.
                </p>
                <Link to="/vehicles">
                  <Button variant="primary" icon="plus" size="sm">
                    Go to My Vehicles
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {vehicles.map((v) => {
                  const isVerified = v.verificationStatus === 'verified';
                  const isSelected = selectedVehicleId === v.id;

                  return (
                    <div
                      key={v.id}
                      onClick={() => isVerified && setSelectedVehicleId(v.id)}
                      className={`flex items-center justify-between p-4 rounded-xl border transition ${
                        !isVerified
                          ? 'border-zinc-200 bg-zinc-50/60 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'border-[#A6192E] bg-[#FDECEE]/40 ring-1 ring-[#A6192E] cursor-pointer'
                          : 'border-zinc-200 bg-white hover:border-zinc-300 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                          <Icon name={v.type === 'motorcycle' ? 'motorcycle' : 'car'} className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="font-extrabold text-sm text-zinc-900 block">
                            {v.plateNumber}
                          </span>
                          <span className="text-xs text-zinc-500 capitalize">
                            {v.type} {v.make ? `· ${v.make}` : ''} {v.model ? v.model : ''}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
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
                            className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? 'border-[#A6192E] bg-[#A6192E] text-white'
                                : 'border-zinc-300'
                            }`}
                          >
                            {isSelected && <Icon name="check" className="h-3 w-3" />}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-between items-center pt-4 border-t border-zinc-100">
              <Button variant="secondary" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                variant="primary"
                icon="arrow"
                iconPosition="right"
                disabled={!selectedVehicle || selectedVehicle.verificationStatus !== 'verified'}
                onClick={() => setStep(3)}
              >
                Proceed to Slot Selection
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* STEP 3: Zone & Slot Selection */}
      {step === 3 && (
        <Card title="Step 3: Select Zone & Parking Slot" subtitle="Choose your campus zone and tap on an available slot cell">
          <div className="space-y-4 pt-2">
            {/* Zone Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setSelectedZoneId(z.id)}
                  className={`p-3.5 rounded-xl border text-left transition select-none ${
                    selectedZoneId === z.id
                      ? 'border-[#A6192E] bg-[#FDECEE]/30 ring-1 ring-[#A6192E]'
                      : 'border-zinc-200 bg-white hover:border-zinc-300'
                  }`}
                >
                  <span className="font-bold text-sm text-zinc-900 block">{z.name}</span>
                  <span className="text-xs text-zinc-500 block mt-0.5">{z.location}</span>
                  <span className="text-[11px] text-zinc-400 mt-2 block">
                    Hours: {z.operatingHours}
                  </span>
                </button>
              ))}
            </div>

            {/* Auto Assign or Manual Picker */}
            <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
              <span className="text-xs font-semibold text-zinc-500">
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

            {/* Slots Grid */}
            {isLoading ? (
              <div className="p-8 text-center">
                <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-[#A6192E]" />
              </div>
            ) : availableSlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-xs text-zinc-500">
                No available slots matching your vehicle type ({selectedVehicle?.type}) for this time window in this zone. Please select another zone or time window.
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 p-4 max-h-64 overflow-y-auto">
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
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
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 flex items-center justify-between">
                <span>
                  Selected Slot: <strong className="font-extrabold">{selectedSlot.slotNumber}</strong> ({selectedSlot.vehicleType})
                </span>
                <Icon name="check" className="h-4 w-4 text-emerald-700" />
              </div>
            )}

            <div className="flex justify-between items-center pt-4 border-t border-zinc-100">
              <Button variant="secondary" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button
                variant="primary"
                icon="arrow"
                iconPosition="right"
                disabled={!selectedSlotId}
                onClick={() => setStep(4)}
              >
                Review Reservation
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* STEP 4: Review & Confirm */}
      {step === 4 && (
        <Card title="Step 4: Review & Confirm Reservation" subtitle="Please verify your booking details before confirming">
          <div className="space-y-4 pt-2">
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 space-y-3">
              <div className="flex justify-between items-center pb-2 border-b border-zinc-200">
                <span className="text-xs text-zinc-500">Campus Parking Zone:</span>
                <span className="text-sm font-bold text-zinc-900">{selectedZone?.name}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-zinc-200">
                <span className="text-xs text-zinc-500">Designated Slot:</span>
                <span className="text-base font-black text-[#A6192E]">{selectedSlot?.slotNumber}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-zinc-200">
                <span className="text-xs text-zinc-500">Date & Time Window:</span>
                <span className="text-sm font-semibold text-zinc-900">
                  {selectedDate} · {selectedTime} – {computedEndTime} ({durationHours}h)
                </span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-zinc-200">
                <span className="text-xs text-zinc-500">Vehicle:</span>
                <span className="text-sm font-bold text-zinc-900">
                  {selectedVehicle?.plateNumber} ({selectedVehicle?.make} {selectedVehicle?.model})
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-zinc-500">Reserved for:</span>
                <span className="text-xs font-semibold text-zinc-800">{user?.fullName} ({user?.memberType})</span>
              </div>
            </div>

            {/* University Policy Notice */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Icon name="clock" className="h-4 w-4 text-amber-700" />
                15-Minute Arrival Grace Period
              </div>
              <p className="leading-relaxed">
                Per university parking policy, you must arrive within 15 minutes of your scheduled start time ({selectedTime}). Unclaimed slots are automatically expired and released.
              </p>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-zinc-100">
              <Button variant="secondary" onClick={() => setStep(3)}>
                Back
              </Button>
              <Button
                variant="primary"
                icon="check"
                isLoading={isLoading}
                onClick={handleConfirmReservation}
              >
                Confirm & Book Slot
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* STEP 5: Success & Reference Pass Display */}
      {step === 5 && confirmedReservation && (
        <Card className="text-center p-8 rounded-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mb-4">
            <Icon name="check" className="h-8 w-8" />
          </div>

          <h2 className="text-2xl font-black text-zinc-900">Reservation Confirmed!</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Your parking space has been successfully booked.
          </p>

          <div className="mx-auto mt-6 max-w-sm rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 p-6 space-y-4">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">
                Reservation Reference Code
              </span>
              <div className="mt-1 text-2xl font-mono font-black text-[#A6192E]">
                RSV-{String(confirmedReservation.id).padStart(5, '0')}
              </div>
            </div>

            {/* QR Pass representation */}
            <div className="mx-auto w-36 h-36 bg-white p-2 border border-zinc-200 rounded-xl shadow-xs flex items-center justify-center">
              <svg className="w-full h-full text-zinc-800" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="2" width="8" height="8" rx="1"/>
                <rect x="14" y="2" width="8" height="8" rx="1"/>
                <rect x="2" y="14" width="8" height="8" rx="1"/>
                <rect x="5" y="5" width="2" height="2" fill="currentColor"/>
                <rect x="17" y="5" width="2" height="2" fill="currentColor"/>
                <rect x="5" y="17" width="2" height="2" fill="currentColor"/>
                <path d="M14 14h2v2h-2zM18 14h2v4h-2zM14 18h4v2h-4z"/>
              </svg>
            </div>

            <div className="text-left space-y-1.5 text-xs border-t border-zinc-200 pt-3">
              <div className="flex justify-between">
                <span className="text-zinc-500">Zone:</span>
                <span className="font-bold text-zinc-900">
                  {confirmedReservation.slot?.zone?.name || 'Campus Parking'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Slot:</span>
                <span className="font-black text-[#A6192E]">
                  {confirmedReservation.slot?.slotNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Plate:</span>
                <span className="font-bold text-zinc-900">
                  {confirmedReservation.vehicle?.plateNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Time Window:</span>
                <span className="font-medium text-zinc-800">
                  {new Date(confirmedReservation.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(confirmedReservation.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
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
        </Card>
      )}
    </div>
  );
};
