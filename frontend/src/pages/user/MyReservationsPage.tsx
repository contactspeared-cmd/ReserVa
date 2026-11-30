import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, Reservation } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Tabs } from '../../components/common/Tabs';
import { Modal } from '../../components/common/Modal';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';

export const MyReservationsPage: React.FC = () => {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [cancelModalId, setCancelModalId] = useState<number | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const navigate = useNavigate();
  const { socket } = useAuth();

  const fetchReservations = async () => {
    try {
      setIsLoading(true);
      const res = await api.getMyReservations();
      setReservations(res.reservations);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReservations();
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
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to cancel reservation.');
    } finally {
      setIsCancelling(false);
    }
  };

  const now = new Date();

  const filteredReservations = reservations.filter((r) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'active') return r.status === 'occupied' || (r.status === 'reserved' && new Date(r.startTime) <= now && new Date(r.endTime) > now);
    if (activeTab === 'upcoming') return r.status === 'reserved' && new Date(r.startTime) > now;
    if (activeTab === 'past') return r.status === 'expired' || r.status === 'cancelled';
    return true;
  });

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
            count: reservations.filter((r) => ['expired', 'cancelled'].includes(r.status)).length,
          },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {[1, 2].map((n) => (
            <div key={n} style={{ height: '160px', borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '24px', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      ) : filteredReservations.length === 0 ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px dashed var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px', color: 'var(--color-border)' }}>
            <Icon name="ticket" size={40} />
          </div>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#27272A', margin: 0 }}>No reservations in this category</h3>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px', maxWidth: '380px', marginInline: 'auto' }}>
            Book an available slot at Campus A or Campus B parking grounds.
          </p>
          <Button
            variant="primary"
            icon="plus"
            size="sm"
            style={{ marginTop: '16px' }}
            onClick={() => navigate('/reserve')}
          >
            Reserve a Slot
          </Button>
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
