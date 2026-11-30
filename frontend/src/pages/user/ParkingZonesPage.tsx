import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Zone } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Icon } from '../../components/common/Icon';

export const ParkingZonesPage: React.FC = () => {
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { socket } = useAuth();
  const navigate = useNavigate();

  const fetchZones = async () => {
    try {
      setIsLoading(true);
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err) {
      console.error('Failed to fetch zones:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  // Listen for live updates
  useEffect(() => {
    if (!socket) return;
    const handleSlotUpdate = () => {
      fetchZones();
    };
    socket.on('slot:updated', handleSlotUpdate);
    socket.on('reservation:changed', handleSlotUpdate);

    return () => {
      socket.off('slot:updated', handleSlotUpdate);
      socket.off('reservation:changed', handleSlotUpdate);
    };
  }, [socket]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Campus Parking Zones</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Select a designated WMSU campus zone to inspect live availability or reserve a slot
          </p>
        </div>
        <Button
          variant="primary"
          icon="ticket"
          onClick={() => navigate('/reserve')}
        >
          Reserve a Slot
        </Button>
      </div>

      {/* Zone Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((n) => (
            <div key={n} className="h-64 rounded-2xl border border-zinc-200 bg-white p-6 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {zones.map((zone) => {
            const available = zone.availableSlots ?? 0;
            const total = zone.totalSlots || zone.capacity;
            const occupancyPct = total > 0 ? Math.round(((total - available) / total) * 100) : 0;
            const isFewLeft = available > 0 && available <= 15;
            const isFull = available === 0;

            return (
              <Card
                key={zone.id}
                className="flex flex-col justify-between p-6 rounded-2xl hover:shadow-md transition"
                headerAction={
                  <Badge
                    status={isFull ? 'Occupied' : isFewLeft ? 'Maintenance' : 'Available'}
                  />
                }
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDECEE] text-[#A6192E]">
                      <Icon name="map" className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold tracking-tight text-zinc-900">
                        {zone.name}
                      </h2>
                      <p className="text-xs text-zinc-500 flex items-center gap-1">
                        <Icon name="map" className="h-3 w-3" />
                        <span>{zone.location}</span>
                      </p>
                    </div>
                  </div>

                  {/* Availability Gauge */}
                  <div className="mt-5 rounded-xl bg-zinc-50 p-4 border border-zinc-100">
                    <div className="flex justify-between items-end mb-2">
                      <div>
                        <span className="text-2xl font-black text-zinc-900">{available}</span>
                        <span className="text-xs font-semibold text-zinc-500 ml-1.5">
                          / {total} slots available
                        </span>
                      </div>
                      <span className="text-xs font-bold text-zinc-600">{occupancyPct}% full</span>
                    </div>

                    {/* Progress bar */}
                    <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          occupancyPct > 85
                            ? 'bg-[#A6192E]'
                            : occupancyPct > 60
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] pt-2 border-t border-zinc-200/60">
                      <div>
                        <span className="block text-zinc-400">Reserved</span>
                        <span className="font-bold text-[#A6192E]">{zone.reservedSlots ?? 0}</span>
                      </div>
                      <div>
                        <span className="block text-zinc-400">Occupied</span>
                        <span className="font-bold text-zinc-800">{zone.occupiedSlots ?? 0}</span>
                      </div>
                      <div>
                        <span className="block text-zinc-400">Maintenance</span>
                        <span className="font-bold text-amber-700">{zone.maintenanceSlots ?? 0}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-zinc-600">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 flex items-center gap-1.5">
                        <Icon name="clock" className="h-3.5 w-3.5 text-zinc-400" />
                        Operating Hours:
                      </span>
                      <span className="font-semibold text-zinc-800">{zone.operatingHours}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500 flex items-center gap-1.5">
                        <Icon name="car" className="h-3.5 w-3.5 text-zinc-400" />
                        Allowed Vehicles:
                      </span>
                      <span className="font-semibold text-zinc-800 capitalize">
                        {zone.allowedVehicleType} (Cars, Motorcycles, PWD)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-3 pt-4 border-t border-zinc-100">
                  <Button
                    variant="outline"
                    className="flex-1"
                    icon="grid"
                    onClick={() => navigate(`/slots?zoneId=${zone.id}`)}
                  >
                    View Slot Grid
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    icon="arrow"
                    iconPosition="right"
                    disabled={isFull}
                    onClick={() => navigate(`/reserve?zoneId=${zone.id}`)}
                  >
                    {isFull ? 'Zone Full' : 'Reserve Slot'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
