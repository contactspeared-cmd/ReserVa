import { createContext, useContext, useState, useEffect } from "react";
import { adminApi } from "../services/api";

const ParkingContext = createContext(null);

export function useParking() {
  return useContext(ParkingContext);
}

// Today's date as text, like "2026-10-23"
const today = new Date().toISOString().slice(0, 10);

const startingZones = [
  { id: 1, name: "Zone A", location: "Main Gate", vehicleType: "Car", capacity: 6 },
  { id: 2, name: "Zone B", location: "Library", vehicleType: "Motorcycle", capacity: 4 },
  { id: 3, name: "Zone C", location: "Gymnasium", vehicleType: "Bicycle", capacity: 3 },
];

const startingSlots = [
  { id: 1, code: "A-01", zoneId: 1 },
  { id: 2, code: "A-02", zoneId: 1 },
  { id: 3, code: "A-03", zoneId: 1 },
  { id: 4, code: "A-04", zoneId: 1 },
  { id: 5, code: "A-05", zoneId: 1 },
  { id: 6, code: "B-01", zoneId: 2 },
  { id: 7, code: "B-02", zoneId: 2 },
  { id: 8, code: "B-03", zoneId: 2 },
  { id: 9, code: "C-01", zoneId: 3 },
  { id: 10, code: "C-02", zoneId: 3 },
];

const startingReservations = [
  { id: 1, user: "Maria Santos", plate: "ABC 123", slotId: 1, date: today, start: "08:00", end: "12:00", status: "occupied" },
  { id: 2, user: "John Reyes", plate: "XYZ 456", slotId: 2, date: today, start: "09:00", end: "11:00", status: "reserved" },
  { id: 3, user: "Ana Cruz", plate: "MOT 789", slotId: 6, date: today, start: "07:30", end: "17:00", status: "occupied" },
  { id: 4, user: "Leo Garcia", plate: "CAR 321", slotId: 3, date: today, start: "06:00", end: "08:00", status: "expired" },
  { id: 5, user: "Mia Lopez", plate: "BIK 001", slotId: 9, date: today, start: "13:00", end: "15:00", status: "reserved" },
  { id: 6, user: "Paul Tan", plate: "DEF 654", slotId: 4, date: today, start: "10:00", end: "12:00", status: "cancelled" },
];

export function ParkingProvider({ children }) {
  const [zones, setZones] = useState(startingZones);
  const [slots, setSlots] = useState(startingSlots);
  const [reservations, setReservations] = useState(startingReservations);
  const [loading, setLoading] = useState(true);

  // Load live data from the backend if available
  useEffect(() => {
    let isMounted = true;

    async function loadLiveData() {
      try {
        const [zonesRes, slotsRes, resRes] = await Promise.allSettled([
          adminApi.getZones(),
          adminApi.getSlots(),
          adminApi.getReservations(),
        ]);

        if (!isMounted) return;

        if (zonesRes.status === 'fulfilled' && zonesRes.value?.zones?.length) {
          setZones(zonesRes.value.zones.map(z => ({
            id: z.id,
            name: z.name,
            location: z.location,
            vehicleType: z.vehicle_type ? (z.vehicle_type.charAt(0).toUpperCase() + z.vehicle_type.slice(1)) : 'Car',
            capacity: z.capacity
          })));
        }

        if (slotsRes.status === 'fulfilled' && slotsRes.value?.slots?.length) {
          setSlots(slotsRes.value.slots.map(s => ({
            id: s.id,
            code: s.slot_code,
            zoneId: s.zone_id,
            status: s.status
          })));
        }

        if (resRes.status === 'fulfilled' && resRes.value?.reservations?.length) {
          setReservations(resRes.value.reservations.map(r => ({
            id: r.id,
            user: r.user_name || 'Campus User',
            plate: r.plate_number || 'N/A',
            slotId: r.slot_id,
            date: r.start_time ? r.start_time.slice(0, 10) : today,
            start: r.start_time ? new Date(r.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '08:00',
            end: r.end_time ? new Date(r.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '12:00',
            status: r.status
          })));
        }
      } catch (err) {
        console.warn('Backend not reachable; running with fallback parking state:', err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadLiveData();
    return () => { isMounted = false; };
  }, []);

  function makeId() {
    return Date.now();
  }

  function getZone(zoneId) {
    return zones.find((zone) => zone.id === zoneId);
  }

  function getSlot(slotId) {
    return slots.find((slot) => slot.id === slotId);
  }

  function slotStatus(slotId) {
    let status = "available";

    for (const reservation of reservations) {
      if (reservation.slotId !== slotId) continue;

      if (reservation.status === "occupied") {
        return "occupied";
      }
      if (reservation.status === "reserved") {
        status = "reserved";
      }
    }

    return status;
  }

  // ---------- Zones ----------

  async function addZone(newZone) {
    const tempId = makeId();
    const zoneWithId = { ...newZone, id: tempId };
    setZones(prev => [...prev, zoneWithId]);

    try {
      const res = await adminApi.createZone({
        name: newZone.name,
        location: newZone.location,
        vehicle_type: newZone.vehicleType.toLowerCase(),
        capacity: newZone.capacity
      });
      if (res?.zone?.id) {
        setZones(prev => prev.map(z => z.id === tempId ? { ...z, id: res.zone.id } : z));
      }
    } catch (err) {
      console.warn('Could not persist new zone to backend:', err.message);
    }
  }

  async function updateZone(zoneId, changes) {
    setZones(prev => prev.map(z => z.id === zoneId ? { ...z, ...changes } : z));

    try {
      await adminApi.updateZone(zoneId, {
        name: changes.name,
        location: changes.location,
        vehicle_type: changes.vehicleType ? changes.vehicleType.toLowerCase() : undefined,
        capacity: changes.capacity
      });
    } catch (err) {
      console.warn('Could not persist zone update to backend:', err.message);
    }
  }

  async function deleteZone(zoneId) {
    const slotsInZone = slots.filter((slot) => slot.zoneId === zoneId);
    const slotIdsInZone = slotsInZone.map((slot) => slot.id);

    setZones(prev => prev.filter((zone) => zone.id !== zoneId));
    setSlots(prev => prev.filter((slot) => slot.zoneId !== zoneId));
    setReservations(prev => prev.filter((r) => !slotIdsInZone.includes(r.slotId)));

    try {
      await adminApi.deleteZone(zoneId);
    } catch (err) {
      console.warn('Could not persist zone deletion to backend:', err.message);
    }
  }

  // ---------- Slots ----------

  async function addSlot(newSlot) {
    const tempId = makeId();
    const slotWithId = { ...newSlot, id: tempId };
    setSlots(prev => [...prev, slotWithId]);

    try {
      const res = await adminApi.createSlot({
        slot_code: newSlot.code,
        zone_id: newSlot.zoneId
      });
      if (res?.slot?.id) {
        setSlots(prev => prev.map(s => s.id === tempId ? { ...s, id: res.slot.id } : s));
      }
    } catch (err) {
      console.warn('Could not persist new slot to backend:', err.message);
    }
  }

  async function updateSlot(slotId, changes) {
    setSlots(prev => prev.map(s => s.id === slotId ? { ...s, ...changes } : s));

    try {
      await adminApi.updateSlot(slotId, {
        slot_code: changes.code,
        zone_id: changes.zoneId
      });
    } catch (err) {
      console.warn('Could not persist slot update to backend:', err.message);
    }
  }

  async function deleteSlot(slotId) {
    setSlots(prev => prev.filter((slot) => slot.id !== slotId));
    setReservations(prev => prev.filter((r) => r.slotId !== slotId));

    try {
      await adminApi.deleteSlot(slotId);
    } catch (err) {
      console.warn('Could not persist slot deletion to backend:', err.message);
    }
  }

  // ---------- Reservations ----------

  async function setReservationStatus(reservationId, newStatus) {
    setReservations(prev => prev.map(r => r.id === reservationId ? { ...r, status: newStatus } : r));

    try {
      await adminApi.updateReservationStatus(reservationId, newStatus);
    } catch (err) {
      console.warn('Could not persist reservation status update to backend:', err.message);
    }
  }

  async function deleteReservation(reservationId) {
    setReservations(prev => prev.filter((r) => r.id !== reservationId));

    try {
      await adminApi.deleteReservation(reservationId);
    } catch (err) {
      console.warn('Could not persist reservation deletion to backend:', err.message);
    }
  }

  const sharedStuff = {
    zones,
    slots,
    reservations,
    loading,

    getZone,
    getSlot,
    slotStatus,

    addZone,
    updateZone,
    deleteZone,
    addSlot,
    updateSlot,
    deleteSlot,
    setReservationStatus,
    deleteReservation,
  };

  return <ParkingContext.Provider value={sharedStuff}>{children}</ParkingContext.Provider>;
}
