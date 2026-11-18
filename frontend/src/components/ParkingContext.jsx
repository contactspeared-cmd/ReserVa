import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { adminApi } from "../services/api";

const ParkingContext = createContext(null);

export function useParking() {
  return useContext(ParkingContext);
}

const today = new Date().toISOString().slice(0, 10);

export function ParkingProvider({ children }) {
  const [zones, setZones] = useState([]);
  const [slots, setSlots] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load live data from PostgreSQL via backend API
  const loadLiveData = useCallback(async () => {
    try {
      const [zonesRes, slotsRes, resRes] = await Promise.allSettled([
        adminApi.getZones(),
        adminApi.getSlots(),
        adminApi.getReservations(),
      ]);

      if (zonesRes.status === 'fulfilled' && zonesRes.value?.zones) {
        setZones(zonesRes.value.zones.map(z => ({
          id: z.id,
          name: z.name,
          location: z.location,
          vehicleType: z.vehicle_type ? (z.vehicle_type.charAt(0).toUpperCase() + z.vehicle_type.slice(1)) : 'Car',
          capacity: z.capacity
        })));
      }

      if (slotsRes.status === 'fulfilled' && slotsRes.value?.slots) {
        setSlots(slotsRes.value.slots.map(s => ({
          id: s.id,
          code: s.slot_code,
          zoneId: s.zone_id,
          status: s.status
        })));
      }

      if (resRes.status === 'fulfilled' && resRes.value?.reservations) {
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
      console.error('Failed to load data from PostgreSQL:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function fetchData() {
      try {
        const [zonesRes, slotsRes, resRes] = await Promise.allSettled([
          adminApi.getZones(),
          adminApi.getSlots(),
          adminApi.getReservations(),
        ]);

        if (ignore) return;

        if (zonesRes.status === 'fulfilled' && zonesRes.value?.zones) {
          setZones(zonesRes.value.zones.map(z => ({
            id: z.id,
            name: z.name,
            location: z.location,
            vehicleType: z.vehicle_type ? (z.vehicle_type.charAt(0).toUpperCase() + z.vehicle_type.slice(1)) : 'Car',
            capacity: z.capacity
          })));
        }

        if (slotsRes.status === 'fulfilled' && slotsRes.value?.slots) {
          setSlots(slotsRes.value.slots.map(s => ({
            id: s.id,
            code: s.slot_code,
            zoneId: s.zone_id,
            status: s.status
          })));
        }

        if (resRes.status === 'fulfilled' && resRes.value?.reservations) {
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
        console.error('Failed to load data from PostgreSQL:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchData();
    return () => { ignore = true; };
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

  // ---------- Zones (persisted in PostgreSQL) ----------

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
      console.error('Failed to create zone in PostgreSQL:', err.message);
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
      console.error('Failed to update zone in PostgreSQL:', err.message);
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
      console.error('Failed to delete zone in PostgreSQL:', err.message);
    }
  }

  // ---------- Slots (persisted in PostgreSQL) ----------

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
      console.error('Failed to create slot in PostgreSQL:', err.message);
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
      console.error('Failed to update slot in PostgreSQL:', err.message);
    }
  }

  async function deleteSlot(slotId) {
    setSlots(prev => prev.filter((slot) => slot.id !== slotId));
    setReservations(prev => prev.filter((r) => r.slotId !== slotId));

    try {
      await adminApi.deleteSlot(slotId);
    } catch (err) {
      console.error('Failed to delete slot in PostgreSQL:', err.message);
    }
  }

  // ---------- Reservations (persisted in PostgreSQL) ----------

  async function setReservationStatus(reservationId, newStatus) {
    setReservations(prev => prev.map(r => r.id === reservationId ? { ...r, status: newStatus } : r));

    try {
      await adminApi.updateReservationStatus(reservationId, newStatus);
    } catch (err) {
      console.error('Failed to update reservation status in PostgreSQL:', err.message);
    }
  }

  async function deleteReservation(reservationId) {
    setReservations(prev => prev.filter((r) => r.id !== reservationId));

    try {
      await adminApi.deleteReservation(reservationId);
    } catch (err) {
      console.error('Failed to delete reservation in PostgreSQL:', err.message);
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
    refreshData: loadLiveData,
  };

  return <ParkingContext.Provider value={sharedStuff}>{children}</ParkingContext.Provider>;
}
