import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

const StaffScopeContext = createContext(null);
const KEY = 'reserva_staff_zone';

/**
 * Staff are locked to their assigned zone (the server enforces it). Admins using
 * the staff portal pick which zone to operate; the choice is remembered.
 */
export function StaffScopeProvider({ children }) {
  const { user, socket } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [zones, setZones] = useState([]);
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
          return user.assignedZoneId || res.zones?.[0]?.id || null;
        });
      })
      .catch(() => setZones([]));
  }, [isAdmin, user?.assignedZoneId]);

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
    return {
      isAdmin,
      zones,
      zoneId: isAdmin ? zoneId : user?.assignedZoneId ?? null,
      setZoneId,
      // Query params for /staff endpoints. Staff send nothing; the server uses their assignment.
      scope: isAdmin && zoneId ? { zoneId } : {},
      ready: !isAdmin || Boolean(zoneId) || zones.length === 0,
    };
  }, [isAdmin, zones, zoneId, user?.assignedZoneId]);

  return <StaffScopeContext.Provider value={value}>{children}</StaffScopeContext.Provider>;
}

export function useStaffScope() {
  return useContext(StaffScopeContext) || { isAdmin: false, zones: [], zoneId: null, setZoneId: () => {}, scope: {}, ready: true };
}
