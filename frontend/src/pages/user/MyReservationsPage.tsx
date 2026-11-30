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

  // Socket updates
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">My Reservations</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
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

      {/* Tabs */}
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

      {/* Reservations Cards List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-40 rounded-2xl border border-zinc-200 bg-white p-6 animate-pulse" />
          ))}
        </div>
      ) : filteredReservations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Icon name="ticket" className="mx-auto h-10 w-10 text-zinc-300 mb-2" />
          <h3 className="text-sm font-bold text-zinc-800">No reservations in this category</h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">
            Book an available slot at Campus A or Campus B parking grounds.
          </p>
          <Button
            variant="primary"
            icon="plus"
            size="sm"
            className="mt-4"
            onClick={() => navigate('/reserve')}
          >
            Reserve a Slot
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReservations.map((res) => {
            const startTime = new Date(res.startTime);
            const endTime = new Date(res.endTime);
            const isCanCancel = res.status === 'reserved' && now < startTime;

            return (
              <Card
                key={res.id}
                className="p-5 rounded-2xl"
                headerAction={<Badge status={res.status} />}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-bold text-[#A6192E]">
                        RSV-{String(res.id).padStart(5, '0')}
                      </span>
                      <span className="text-zinc-300">·</span>
                      <span className="text-xs font-semibold text-zinc-500">
                        {res.slot?.zone?.name || 'Campus Zone'}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-3">
                      <span className="text-xl font-black text-zinc-900">
                        Slot {res.slot?.slotNumber}
                      </span>
                      <span className="text-xs font-bold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
                        {res.vehicle?.plateNumber} ({res.vehicle?.model || res.vehicle?.type})
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-zinc-600">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Icon name="calendar" className="h-4 w-4 text-zinc-400" />
                        {startTime.toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span className="flex items-center gap-1.5 font-medium">
                        <Icon name="clock" className="h-4 w-4 text-zinc-400" />
                        {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center">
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

                {/* Leeway status banner for active / reserved bookings */}
                {res.status === 'reserved' && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Icon name="clock" className="h-4 w-4 text-amber-700 shrink-0" />
                      <span>
                        <strong>15-Minute Grace Period:</strong> You must arrive and park within 15 minutes of {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
                      </span>
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 shrink-0 ml-2">
                      Arrival Window
                    </span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Cancel Confirmation Modal */}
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
        <p className="text-sm text-zinc-600">
          Are you sure you want to cancel this reservation? The slot will be immediately released back to the campus pool for other students and staff.
        </p>
      </Modal>

      {/* Toast Notification */}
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
