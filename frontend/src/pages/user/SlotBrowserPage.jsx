import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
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
import { CarParkMap } from '../../components/common/CarParkMap';
import { CampusBookingModal } from '../../components/common/CampusBookingModal';

export const SlotBrowserPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { socket } = useAuth();

  const [slots, setSlots] = useState([]);
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [viewMode, setViewMode] = useState('map');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [selectedCampusZone, setSelectedCampusZone] = useState(null);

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
      setLoadError(null);
      const params = { limit: 500 };
      if (searchQuery.trim()) params.q = searchQuery.trim();
      if (zoneId !== 'all') params.zoneId = parseInt(zoneId, 10);
      if (vehicleType !== 'all') params.vehicleType = vehicleType;
      if (status !== 'all') params.status = status;

      const res = await api.getSlots(params);
      setSlots(res.data);
    } catch (err) {
      setLoadError(err.message || 'Failed to load parking slots. Please try again.');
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

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchSlots();
  };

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

  // Group slots by campus zone so "All Zones" still renders one card per zone.
  const slotGroups = Object.values(
    slots.reduce((groups, slot) => {
      const key = slot.zoneId ?? 'unknown';
      if (!groups[key]) {
        groups[key] = {
          zoneId: key,
          zoneName: slot.zone?.name || `Zone ${slot.zoneId}`,
          slots: [],
        };
      }
      groups[key].slots.push(slot);
      return groups;
    }, {})
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Slot Browser</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Search, filter, and view real-time slot occupancy across campus zones
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Tabs
            variant="segmented"
            tabs={[
              { id: 'map', label: 'Car Park Map', icon: 'map' },
              { id: 'grid', label: 'Grid View', icon: 'grid' },
              { id: 'table', label: 'List View', icon: 'file' },
            ]}
            activeTab={viewMode}
            onChange={(id) => setViewMode(id)}
          />
        </div>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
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

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', fontSize: '12px', color: '#3F3F46', background: '#fff', padding: '12px', borderRadius: '12px', border: '1px solid #F4F4F5', boxShadow: 'var(--shadow-card)' }}>
        <span style={{ fontWeight: 700, color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '10px' }}>Legend:</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ height: '12px', width: '12px', borderRadius: '4px', background: '#D1FAE5', border: '1px solid #6EE7B7', display: 'inline-block' }} />
          <span>Available</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ height: '12px', width: '12px', borderRadius: '4px', background: 'var(--color-primary-tint)', border: '1px solid #FCA5A5', display: 'inline-block' }} />
          <span>Reserved</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ height: '12px', width: '12px', borderRadius: '4px', background: '#E4E4E7', border: '1px solid #D4D4D8', display: 'inline-block' }} />
          <span>Occupied</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ height: '12px', width: '12px', borderRadius: '4px', background: '#FEF3C7', border: '1px solid #FCD34D', display: 'inline-block' }} />
          <span>Maintenance</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto', color: '#A1A1AA' }}>
          <Icon name="pwd" className="h-3.5 w-3.5" />
          <span>PWD Slot</span>
          <span style={{ margin: '0 4px' }}>·</span>
          <Icon name="motorcycle" className="h-3.5 w-3.5" />
          <span>Motorcycle Slot</span>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          style={{ borderRadius: '12px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px 16px', fontSize: '12px', color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="warning" size={16} />
            <span>{loadError}</span>
          </span>
          <Button variant="outline" size="sm" onClick={fetchSlots}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <span style={{ display: 'inline-block', width: 24, height: 24, border: '2px solid var(--color-border)', borderTopColor: 'var(--color-primary)', borderRadius: '50%', animation: 'res-spin 0.7s linear infinite' }} />
          <p style={{ marginTop: '8px', fontSize: '12px', color: 'var(--color-text-muted)' }}>Loading campus parking slots...</p>
        </div>
      ) : slots.length === 0 && !loadError ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px dashed var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', color: 'var(--color-border)' }}>
            <Icon name="search" size={32} />
          </div>
          <p style={{ fontSize: '14px', fontWeight: 600, color: '#3F3F46' }}>No parking slots matched your filters.</p>
          <Button
            variant="outline"
            size="sm"
            style={{ marginTop: '12px' }}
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
      ) : viewMode === 'map' ? (
        <CarParkMap
          slots={slots}
          zones={zones}
          selectedSlot={selectedSlot}
          onSelectSlot={(s) => setSelectedSlot(s)}
          onSelectCampus={(zone) => setSelectedCampusZone(zone)}
          filterVehicleType={vehicleType}
          filterStatus={status}
          searchQuery={searchQuery}
        />
      ) : viewMode === 'grid' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {slotGroups.map((group) => (
            <div
              key={group.zoneId}
              style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '24px', boxShadow: 'var(--shadow-card)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid #F4F4F5' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 800, color: 'var(--color-text)' }}>
                  <Icon name="map" size={16} />
                  {group.zoneName}
                </span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text-muted)', background: '#F4F4F5', borderRadius: '999px', padding: '2px 10px' }}>
                  {group.slots.length} slots
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))', gap: '10px' }}>
                {group.slots.map((s) => (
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
          ))}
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
                <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>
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

      {selectedCampusZone && (
        <CampusBookingModal
          isOpen={!!selectedCampusZone}
          zone={selectedCampusZone}
          onClose={() => setSelectedCampusZone(null)}
          onReservationCreated={() => {
            fetchSlots();
            fetchZones();
          }}
        />
      )}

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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '12px', background: '#FAFAFA', border: '1px solid #F4F4F5' }}>
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)' }}>Live Status:</span>
              <Badge status={selectedSlot.status} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '12px', background: '#FAFAFA', border: '1px solid #F4F4F5' }}>
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)' }}>Vehicle Type:</span>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text)', textTransform: 'capitalize' }}>
                {selectedSlot.vehicleType === 'pwd' ? '4-Wheel Car (PWD Accessible ♿)' : selectedSlot.vehicleType}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '12px', background: '#FAFAFA', border: '1px solid #F4F4F5' }}>
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-muted)' }}>Campus Location:</span>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text)' }}>
                {selectedSlot.zone?.location || 'Campus Grounds'}
              </span>
            </div>

            <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: 'rgba(250,250,250,0.5)', padding: '12px', fontSize: '12px', color: '#3F3F46' }}>
              <span style={{ fontWeight: 700, color: '#3F3F46' }}>Leeway & Booking Guidelines:</span>
              <p style={{ marginTop: '4px' }}>
                You may reserve this slot up to 3 days in advance. A 15-minute arrival leeway applies upon reservation start time.
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
