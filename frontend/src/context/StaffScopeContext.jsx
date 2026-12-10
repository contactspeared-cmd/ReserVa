import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

const StaffScopeContext = createContext(null);
const KEY = 'reserva_staff_zone';

/**
 * Staff work in the zones assigned to them (the server enforces it); admins in any.
 * With more than one, they pick which to look at, and the choice is remembered.
 */
export function StaffScopeProvider({ children }) {
  const { user, socket } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [allZones, setZones] = useState([]);
  const myZones = user?.zones;
  const zones = useMemo(() => (isAdmin ? allZones : myZones || []), [isAdmin, allZones, myZones]);
  const [zoneId, setZoneIdState] = useState(() => {
    const stored = Number(localStorage.getItem(KEY));
    return Number.isSafeInteger(stored) && stored > 0 ? stored : null;
  });

  useEffect(() => {
    if (!isAdmin) return;
    api
      .getZones()
      .then((res) => {
        setZones(res.zones || []);
        setZoneIdState((current) => {
          if (current && res.zones?.some((z) => z.id === current)) return current;
          return res.zones?.[0]?.id || null;
        });
      })
      .catch(() => setZones([]));
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && socket && zoneId) socket.emit('zone:watch', zoneId);
  }, [isAdmin, socket, zoneId]);

  const value = useMemo(() => {
    const setZoneId = (id) => {
      setZoneIdState(id);
      try {
        localStorage.setItem(KEY, String(id));
      } catch {
        /* ignore */
      }
    };
    const current = isAdmin ? zoneId : (zones.find((z) => z.id === zoneId) || zones[0])?.id ?? null;
    return {
      isAdmin,
      zones,
      zoneId: current,
      setZoneId,
      // Query params for /staff endpoints.
      scope: current ? { zoneId: current } : {},
      ready: !isAdmin || Boolean(zoneId) || zones.length === 0,
    };
  }, [isAdmin, zones, zoneId]);

  return <StaffScopeContext.Provider value={value}>{children}</StaffScopeContext.Provider>;
}

export function useStaffScope() {
  return useContext(StaffScopeContext) || { isAdmin: false, zones: [], zoneId: null, setZoneId: () => {}, scope: {}, ready: true };
}
