import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Tabs } from '../../components/common/Tabs';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';
import { DateFilter, DEFAULT_DATE_FILTER, matchesDateFilter } from '../../components/common/DateFilter';
import { PAST_RESERVATION_STATUSES } from '../../constants/status';

export const MyReservationsPage = () => {
  const [reservations, setReservations] = useState([]);
  const [zones, setZones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(DEFAULT_DATE_FILTER);
  const [cancelModalId, setCancelModalId] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');
  const navigate = useNavigate();
  const { socket } = useAuth();

  const fetchReservations = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await api.getMyReservations();
      setReservations(res.reservations);
    } catch (err) {
      setLoadError(err.message || 'Failed to load your reservations. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, []);

  useEffect(() => {
    if (typeof api.getZones !== 'function') return;
    api
      .getZones()
      .then((res) => setZones(res.zones || []))
      .catch((err) => console.warn('Failed to load zones:', err.message));
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      fetchReservations();
    };
    socket.on('reservation:changed', handleUpdate);
    socket.on('slot:updated', handleUpdate);

    return () => {
      socket.off('reservation:changed', handleUpdate);
      socket.off('slot:updated', handleUpdate);
    };
  }, [socket]);

  const handleCancelReservation = async () => {
    if (!cancelModalId) return;
    setIsCancelling(true);
    try {
      const res = await api.cancelReservation(cancelModalId);
      setToastType('success');
      setToastMessage(res.message);
      setCancelModalId(null);
      await fetchReservations();
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to cancel reservation.');
    } finally {
      setIsCancelling(false);
    }
  };

  const now = new Date();

  const zoneNames = [
    ...new Set([
      ...zones.map((z) => z.name),
      ...reservations.map((r) => r.slot?.zone?.name),
    ]),
  ].filter(Boolean);
  const yearOptions = [
    ...new Set(
      reservations
        .map((r) => new Date(r.startTime).getFullYear())
        .filter((y) => !Number.isNaN(y))
    ),
  ].sort((a, b) => b - a);
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters = normalizedQuery !== '' || zoneFilter !== 'all' || dateFilter.preset !== 'all';

  const matchesSearch = (r) => {
    if (!normalizedQuery) return true;
    const haystack = [
      r.referenceCode,
      `RSV-${String(r.id).padStart(5, '0')}`,
      r.slot?.zone?.name,
      r.slot?.slotNumber,
      r.vehicle?.plateNumber,
      r.vehicle?.make,
      r.vehicle?.model,
      r.vehicle?.type,
      r.status,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  };

  const filteredReservations = reservations.filter((r) => {
    if (activeTab === 'active' && !(r.status === 'occupied' || (r.status === 'reserved' && new Date(r.startTime) <= now && new Date(r.endTime) > now))) return false;
    if (activeTab === 'upcoming' && !(r.status === 'reserved' && new Date(r.startTime) > now)) return false;
    if (activeTab === 'past' && !PAST_RESERVATION_STATUSES.includes(r.status)) return false;
    if (zoneFilter !== 'all' && r.slot?.zone?.name !== zoneFilter) return false;
    if (!matchesDateFilter(r.startTime, dateFilter)) return false;
    return matchesSearch(r);
  });

  const clearFilters = () => {
    setSearchQuery('');
    setZoneFilter('all');
    setDateFilter(DEFAULT_DATE_FILTER);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>My Reservations</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            View your campus parking booking history, active passes, and schedule
          </p>
        </div>
        <Button
          variant="primary"
          icon="plus"
          onClick={() => navigate('/reserve')}
        >
          Book New Slot
        </Button>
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
          <Button variant="outline" size="sm" onClick={fetchReservations}>
            Retry
          </Button>
        </div>
      )}

      <Tabs
        tabs={[
          { id: 'all', label: 'All Bookings', count: reservations.length },
          {
            id: 'upcoming',
            label: 'Upcoming',
            count: reservations.filter((r) => r.status === 'reserved' && new Date(r.startTime) > now).length,
          },
          {
            id: 'active',
            label: 'Active Now',
            count: reservations.filter((r) => r.status === 'occupied' || (r.status === 'reserved' && new Date(r.startTime) <= now && new Date(r.endTime) > now)).length,
          },
          {
            id: 'past',
            label: 'Past / Cancelled',
            count: reservations.filter((r) => PAST_RESERVATION_STATUSES.includes(r.status)).length,
          },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 260px', minWidth: '220px' }}>
          <div style={{ position: 'absolute', left: '12px', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
            <Icon name="search" size={16} />
          </div>
          <input
            type="search"
            className="res-input-field"
            placeholder="Search by reference code, plate, slot, zone, or status..."
            aria-label="Search my reservations"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '36px' }}
          />
        </div>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '0 1 220px', minWidth: '180px' }}>
          <select
            className="res-select-field"
            aria-label="Filter reservations by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
          >
            <option value="all">All Zones</option>
            {zoneNames.map((zoneName) => (
              <option key={zoneName} value={zoneName}>
                {zoneName}
              </option>
            ))}
          </select>
          <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
            <Icon name="chevronDown" size={16} />
          </div>
        </div>

        <DateFilter
          value={dateFilter}
          onChange={setDateFilter}
          yearOptions={yearOptions}
          ariaLabel="Filter reservations by date"
          monthAriaLabel="Select reservation month"
          yearAriaLabel="Select reservation year"
        />

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
            Clear Filters
          </Button>
        )}

        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
          Showing {filteredReservations.length} of {reservations.length} bookings
        </span>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {[1, 2].map((n) => (
            <div key={n} style={{ height: '160px', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '24px', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      ) : filteredReservations.length === 0 && !loadError ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px dashed var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', color: 'var(--color-border)' }}>
            <Icon name={reservations.length === 0 ? 'ticket' : 'search'} size={40} />
          </div>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#27272A', margin: 0 }}>
            {reservations.length === 0 ? 'No reservations in this category' : 'No bookings match your filters'}
          </h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px', maxWidth: '380px', marginInline: 'auto' }}>
            {reservations.length === 0
              ? 'Book an available slot at Campus A or Campus B parking grounds.'
              : 'Try a different search term, zone, or status tab.'}
          </p>
          {reservations.length === 0 ? (
            <Button
              variant="primary"
              icon="plus"
              size="sm"
              style={{ marginTop: '16px' }}
              onClick={() => navigate('/reserve')}
            >
              Reserve a Slot
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              style={{ marginTop: '16px' }}
              onClick={clearFilters}
            >
              Clear Filters
            </Button>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filteredReservations.map((res) => {
            const startTime = new Date(res.startTime);
            const endTime = new Date(res.endTime);
            const isCanCancel = res.status === 'reserved' && now < startTime;

            return (
              <Card
                key={res.id}
                headerAction={<Badge status={res.status} />}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '12px', fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary)' }}>
                        {res.referenceCode || `RSV-${String(res.id).padStart(5, '0')}`}
                      </span>
                      <span style={{ color: '#D4D4D8' }}>·</span>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                        {res.slot?.zone?.name || 'Campus Zone'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
                      <span style={{ fontSize: '20px', fontWeight: 900, color: 'var(--color-text)' }}>
                        Slot {res.slot?.slotNumber}
                      </span>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#52525B', background: '#F4F4F5', padding: '2px 8px', borderRadius: '6px' }}>
                        {res.vehicle?.plateNumber} ({res.vehicle?.model || res.vehicle?.type})
                      </span>
                    </div>

                    <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', fontSize: '12px', color: '#52525B' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
                        <Icon name="calendar" size={16} />
                        {startTime.toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
                        <Icon name="clock" size={16} />
                        {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {isCanCancel && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setCancelModalId(res.id)}
                      >
                        Cancel Booking
                      </Button>
                    )}
                  </div>
                </div>

                {res.status === 'reserved' && (
                  <div style={{ marginTop: '16px', borderRadius: '12px', border: '1px solid #FDE68A', background: 'rgba(254, 243, 199, 0.7)', padding: '12px', fontSize: '12px', color: '#78350F', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Icon name="clock" size={16} />
                      <span>
                        <strong>15-Minute Grace Period:</strong> You must arrive and park within 15 minutes of {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
                      </span>
                    </span>
                    <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#92400E' }}>
                      Arrival Window
                    </span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={!!cancelModalId}
        onClose={() => setCancelModalId(null)}
        title="Cancel Parking Reservation"
        subtitle="Free cancellation before scheduled start time"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelModalId(null)}>
              Keep Booking
            </Button>
            <Button
              variant="danger"
              isLoading={isCancelling}
              onClick={handleCancelReservation}
            >
              Yes, Cancel Reservation
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '14px', color: '#52525B', margin: 0 }}>
          Are you sure you want to cancel this reservation? The slot will be immediately released back to the campus pool for other students and staff.
        </p>
      </Modal>

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
