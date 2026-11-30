import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api, Slot, Zone } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Tabs } from '../../components/common/Tabs';
import { SlotGridCell } from '../../components/common/SlotGridCell';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Icon } from '../../components/common/Icon';

export const SlotBrowserPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { socket } = useAuth();

  const [slots, setSlots] = useState<Slot[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [zoneId, setZoneId] = useState(searchParams.get('zoneId') || 'all');
  const [vehicleType, setVehicleType] = useState(searchParams.get('vehicleType') || 'all');
  const [status, setStatus] = useState(searchParams.get('status') || 'all');

  const fetchZones = async () => {
    try {
      const res = await api.getZones();
      setZones(res.zones);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSlots = async () => {
    try {
      setIsLoading(true);
      const params: any = { limit: 200 };
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (zoneId !== 'all') params.zoneId = parseInt(zoneId, 10);
      if (vehicleType !== 'all') params.vehicleType = vehicleType;
      if (status !== 'all') params.status = status;

      const res = await api.getSlots(params);
      setSlots(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  useEffect(() => {
    fetchSlots();
  }, [zoneId, vehicleType, status]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchSlots();
  };

  // Socket live update listener
  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      fetchSlots();
    };
    socket.on('slot:updated', handleUpdate);
    socket.on('reservation:changed', handleUpdate);

    return () => {
      socket.off('slot:updated', handleUpdate);
      socket.off('reservation:changed', handleUpdate);
    };
  }, [socket, zoneId, vehicleType, status]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Slot Browser</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Search, filter, and view real-time slot occupancy across campus zones
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs
            variant="segmented"
            tabs={[
              { id: 'grid', label: 'Grid View', icon: 'grid' },
              { id: 'table', label: 'List View', icon: 'file' },
            ]}
            activeTab={viewMode}
            onChange={(id) => setViewMode(id as any)}
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div className="flex gap-2 sm:col-span-2 md:col-span-1">
            <Input
              placeholder="Search slot (e.g. A1-05)"
              leftIcon="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Select
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            options={[
              { value: 'all', label: 'All Zones' },
              ...zones.map((z) => ({ value: String(z.id), label: z.name })),
            ]}
          />

          <Select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
            options={[
              { value: 'all', label: 'All Vehicle Types' },
              { value: 'car', label: 'Car (4-Wheel)' },
              { value: 'motorcycle', label: 'Motorcycle' },
              { value: 'pwd', label: 'PWD Designated' },
            ]}
          />

          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'available', label: 'Available Only' },
              { value: 'reserved', label: 'Reserved' },
              { value: 'occupied', label: 'Occupied' },
              { value: 'maintenance', label: 'Maintenance' },
            ]}
          />
        </form>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 bg-white p-3 rounded-xl border border-zinc-100 shadow-xs">
        <span className="font-bold text-zinc-400 uppercase tracking-wider text-[10px]">Legend:</span>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-md bg-emerald-100 border border-emerald-300" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-md bg-[#FDECEE] border border-red-300" />
          <span>Reserved</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-md bg-zinc-200 border border-zinc-300" />
          <span>Occupied</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-md bg-amber-100 border border-amber-300" />
          <span>Maintenance</span>
        </div>
        <div className="flex items-center gap-1.5 ml-auto text-zinc-400">
          <Icon name="pwd" className="h-3.5 w-3.5" />
          <span>PWD Slot</span>
          <span className="mx-1">·</span>
          <Icon name="motorcycle" className="h-3.5 w-3.5" />
          <span>Motorcycle Slot</span>
        </div>
      </div>

      {/* Slots Display */}
      {isLoading ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center">
          <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-[#A6192E]" />
          <p className="mt-2 text-xs text-zinc-500">Loading campus parking slots...</p>
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Icon name="search" className="mx-auto h-8 w-8 text-zinc-300 mb-2" />
          <p className="text-sm font-semibold text-zinc-700">No parking slots matched your filters.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setSearchQuery('');
              setZoneId('all');
              setVehicleType('all');
              setStatus('all');
            }}
          >
            Clear Filters
          </Button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2.5">
            {slots.map((s) => (
              <SlotGridCell
                key={s.id}
                slotNumber={s.slotNumber}
                status={s.status}
                vehicleType={s.vehicleType}
                onClick={() => setSelectedSlot(s)}
              />
            ))}
          </div>
        </div>
      ) : (
        <Table
          columns={[
            { key: 'slotNumber', header: 'Slot Number' },
            {
              key: 'zone',
              header: 'Campus Zone',
              render: (s) => s.zone?.name || `Zone ${s.zoneId}`,
            },
            {
              key: 'vehicleType',
              header: 'Designated Type',
              render: (s) => (
                <span className="capitalize font-medium">
                  {s.vehicleType === 'pwd' ? 'Car (PWD ♿)' : s.vehicleType}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Live Status',
              render: (s) => <Badge status={s.status} />,
            },
            {
              key: 'actions',
              header: '',
              render: (s) => (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedSlot(s)}
                >
                  Details
                </Button>
              ),
            },
          ]}
          data={slots}
          keyExtractor={(s) => String(s.id)}
        />
      )}

      {/* Slot Details Modal */}
      {selectedSlot && (
        <Modal
          isOpen={!!selectedSlot}
          onClose={() => setSelectedSlot(null)}
          title={`Slot ${selectedSlot.slotNumber}`}
          subtitle={selectedSlot.zone?.name || 'WMSU Campus Grounds'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setSelectedSlot(null)}>
                Close
              </Button>
              {selectedSlot.status === 'available' && (
                <Button
                  variant="primary"
                  icon="ticket"
                  onClick={() => {
                    navigate(`/reserve?slotId=${selectedSlot.id}&zoneId=${selectedSlot.zoneId}`);
                  }}
                >
                  Reserve this Slot
                </Button>
              )}
            </>
          }
        >
          <div className="space-y-3.5">
            <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-100">
              <span className="text-xs font-medium text-zinc-500">Live Status:</span>
              <Badge status={selectedSlot.status} />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-100">
              <span className="text-xs font-medium text-zinc-500">Vehicle Type:</span>
              <span className="text-xs font-bold text-zinc-900 capitalize">
                {selectedSlot.vehicleType === 'pwd' ? '4-Wheel Car (PWD Accessible ♿)' : selectedSlot.vehicleType}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-100">
              <span className="text-xs font-medium text-zinc-500">Campus Location:</span>
              <span className="text-xs font-bold text-zinc-900">
                {selectedSlot.zone?.location || 'Campus Grounds'}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-xs text-zinc-600">
              <span className="font-bold text-zinc-800">Leeway & Booking Guidelines:</span>
              <p className="mt-1">
                You may reserve this slot up to 3 days in advance. A 15-minute arrival leeway applies upon reservation start time.
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
