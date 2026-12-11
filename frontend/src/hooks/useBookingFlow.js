import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { ACTIVE_RESERVATION_STATUSES } from '../constants/status';
import { toCampusDateString } from '../utils/format';
import {
  DEFAULT_OPERATING_HOURS,
  getDefaultStartTime,
  getStartTimeRange,
  minutesToTime,
  parseOperatingHours,
  timeToMinutes,
} from '../utils/operatingHours';

/** Today's date in campus time (Asia/Manila), never the browser's local day. */
export const localIsoDate = (d = new Date()) => toCampusDateString(d);

/** Campus wall-clock time → ISO string (campus is UTC+8, no DST). */
export function campusIso(date, time) {
  return new Date(`${date}T${time}:00+08:00`).toISOString();
}

/** Which slot types a vehicle may use. */
export function slotFitsVehicle(slot, vehicle) {
  if (!slot || !vehicle) return false;
  if (slot.vehicleType === 'motorcycle') return vehicle.type === 'motorcycle';
  return vehicle.type !== 'motorcycle';
}

export function zoneAllowsVehicle(zone, vehicle) {
  if (!zone || !vehicle) return true;
  if (zone.allowedVehicleType === 'mixed') return true;
  return zone.allowedVehicleType === (vehicle.type === 'motorcycle' ? 'motorcycle' : 'car');
}

/**
 * State and data for booking a slot: zones, verified vehicles, the time window,
 * live availability in that window, booking and waitlisting.
 */
export function useBookingFlow({ initialZoneId, initialSlotId } = {}) {
  const [zones, setZones] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [activeReservation, setActiveReservation] = useState(null);
  const [waitlist, setWaitlist] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [zoneId, setZoneId] = useState(initialZoneId ? Number(initialZoneId) : null);
  const [vehicleId, setVehicleId] = useState(null);
  const [date, setDate] = useState(localIsoDate());
  const [startTime, setStartTime] = useState(() => getDefaultStartTime());
  const [durationHours, setDurationHours] = useState(2);
  const [slotId, setSlotId] = useState(initialSlotId ? Number(initialSlotId) : null);
  // A slot chosen elsewhere (e.g. the map) stays "preferred" and is re-selected
  // whenever the current time window makes it bookable again.
  const [preferredSlotId] = useState(initialSlotId ? Number(initialSlotId) : null);

  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [zoneRes, vehicleRes, resRes, waitRes] = await Promise.all([
        api.getZones(),
        api.getMyVehicles(),
        api.getMyReservations(),
        api.getMyPreBookings().catch(() => ({ preBookings: [] })),
      ]);
      setZones(zoneRes.zones || []);
      setVehicles(vehicleRes.vehicles || []);
      setActiveReservation((resRes.reservations || []).find((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status)) || null);
      setWaitlist((waitRes.preBookings || []).filter((p) => ['waiting', 'notified'].includes(p.status)));
      const verified = (vehicleRes.vehicles || []).filter((v) => v.verificationStatus === 'verified');
      setVehicleId((current) => current ?? (verified.length === 1 ? verified[0].id : null));
    } catch (err) {
      setLoadError(err.message || 'Could not load your booking details.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const zone = zones.find((z) => z.id === zoneId) || null;
  const verifiedVehicles = vehicles.filter((v) => v.verificationStatus === 'verified');
  const vehicle = verifiedVehicles.find((v) => v.id === vehicleId) || null;
  const operatingHours = zone ? parseOperatingHours(zone.operatingHours) : DEFAULT_OPERATING_HOURS;

  // When the zone changes, move the start time into its hours if needed.
  useEffect(() => {
    if (!zone) return;
    const { earliest, latest } = getStartTimeRange({
      operatingHours,
      selectedDate: date,
      todayIso: localIsoDate(),
      durationHours,
    });
    const current = timeToMinutes(startTime);
    if (current < earliest || (latest >= earliest && current > latest)) {
      setStartTime(minutesToTime(Math.max(earliest, Math.min(current, latest))));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneId, date]);

  const timeWindow = useMemo(() => {
    const { earliest, latest } = getStartTimeRange({
      operatingHours,
      selectedDate: date,
      todayIso: localIsoDate(),
      durationHours,
    });
    const startMin = timeToMinutes(startTime || '00:00');
    const valid = Boolean(startTime) && latest >= earliest && startMin >= earliest && startMin <= latest;
    const endTime = minutesToTime(startMin + durationHours * 60);
    return {
      valid,
      startIso: valid ? campusIso(date, startTime) : null,
      endIso: valid ? campusIso(date, endTime) : null,
      endTime,
    };
  }, [operatingHours, date, startTime, durationHours]);

  // Availability for the chosen zone + window.
  const loadSlots = useCallback(async () => {
    if (!zoneId || !timeWindow.valid) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    setSlotsError(null);
    try {
      const res = await api.getSlots({ zoneId, date, startTime, endTime: timeWindow.endTime, limit: 500 });
      setSlots(res.data || []);
    } catch (err) {
      setSlotsError(err.message);
    } finally {
      setSlotsLoading(false);
    }
  }, [zoneId, date, startTime, timeWindow.endTime, timeWindow.valid]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const availableSlots = useMemo(() => slots.filter((s) => s.isAvailableInWindow), [slots]);
  const bookableSlots = useMemo(
    () => availableSlots.filter((s) => slotFitsVehicle(s, vehicle)),
    [availableSlots, vehicle]
  );

  // Keep a chosen slot selected: drop it when it is no longer free, and bring
  // back the preferred one (from the map) once the window allows it.
  useEffect(() => {
    if (!slots.length) return;
    const isBookable = (id) => bookableSlots.some((s) => s.id === id);
    if (preferredSlotId && !slotId && isBookable(preferredSlotId)) {
      setSlotId(preferredSlotId);
      return;
    }
    if (slotId && !isBookable(slotId)) setSlotId(null);
  }, [bookableSlots, slots.length, slotId, preferredSlotId]);

  const slot = bookableSlots.find((s) => s.id === slotId) || null;
  const preferredSlot = slots.find((s) => s.id === preferredSlotId) || null;
  const preferredSlotUnavailable = Boolean(preferredSlotId) && slots.length > 0 && !slot && slotId === null && !bookableSlots.some((s) => s.id === preferredSlotId);

  const book = async (chosen = slot) => {
    const target = chosen || bookableSlots[0];
    if (!target || !vehicle || !timeWindow.valid) throw new Error('Choose a vehicle, a time and a free slot first.');
    const res = await api.createReservation({
      vehicleId: vehicle.id,
      slotId: target.id,
      startTime: timeWindow.startIso,
      endTime: timeWindow.endIso,
    });
    return res.reservation;
  };

  const joinWaitlist = async () => {
    if (!vehicle || !timeWindow.valid) throw new Error('Choose a vehicle and a time first.');
    const res = await api.createPreBooking({
      vehicleId: vehicle.id,
      zoneId: zoneId || null,
      startTime: timeWindow.startIso,
      endTime: timeWindow.endIso,
    });
    await load();
    return res;
  };

  return {
    // data
    zones,
    vehicles,
    verifiedVehicles,
    activeReservation,
    waitlist,
    isLoading,
    loadError,
    reload: load,
    // selection
    zone,
    zoneId,
    setZoneId,
    vehicle,
    vehicleId,
    setVehicleId,
    date,
    setDate,
    startTime,
    setStartTime,
    durationHours,
    setDurationHours,
    operatingHours,
    timeWindow,
    // slots
    slots,
    availableSlots,
    bookableSlots,
    slotsLoading,
    slotsError,
    reloadSlots: loadSlots,
    slot,
    slotId,
    setSlotId,
    preferredSlot,
    preferredSlotUnavailable,
    // actions
    book,
    joinWaitlist,
  };
}
