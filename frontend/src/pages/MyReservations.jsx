import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { userApi } from '../services/api';
import './student.css';

const STATUS_COLORS = {
  reserved: { bg: '#fff1f2', text: '#b91c1c', border: '#fca5a5', label: 'Reserved' },
  occupied: { bg: '#fef3c7', text: '#b45309', border: '#fde68a', label: 'Occupied' },
  completed: { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0', label: 'Completed' },
  cancelled: { bg: '#f1f5f9', text: '#64748b', border: '#e2e8f0', label: 'Cancelled' },
  expired: { bg: '#fee2e2', text: '#b91c1c', border: '#fecaca', label: 'Expired' }
};

export default function MyReservations() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [toast, setToast] = useState('');

  const loadReservations = async () => {
    try {
      const data = await userApi.getMyReservations();
      setReservations(data.reservations || []);
    } catch (err) {
      console.error('Failed to load reservations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function fetchReservations() {
      try {
        const data = await userApi.getMyReservations();
        if (!ignore) {
          setReservations(data.reservations || []);
        }
      } catch (err) {
        console.error('Failed to load reservations:', err);
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    fetchReservations();
    return () => { ignore = true; };
  }, []);

  const handleCancel = async (resId) => {
    if (window.confirm('Are you sure you want to cancel this reservation?')) {
      try {
        await userApi.cancelReservation(resId);
        window.dispatchEvent(new Event('reservationChange'));
        setToast('Reservation successfully cancelled.');
        await loadReservations();
        setTimeout(() => setToast(''), 4000);
      } catch (err) {
        alert(err.message || 'Failed to cancel reservation');
      }
    }
  };

  const handleOccupy = async (resId, slotCode) => {
    try {
      await userApi.occupyReservation(resId);
      window.dispatchEvent(new Event('reservationChange'));
      setToast(`Slot ${slotCode || ''} confirmed as Occupied. Drive safely!`);
      await loadReservations();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      alert(err.message || 'Failed to confirm slot occupation');
    }
  };

  const handleVacate = async (resId, slotCode) => {
    if (window.confirm(`Have you left slot ${slotCode || ''}? Confirming will make this slot available for other students and faculty.`)) {
      try {
        await userApi.vacateReservation(resId);
        window.dispatchEvent(new Event('reservationChange'));
        setToast(`Slot ${slotCode || ''} vacated! The slot is now available for new reservations.`);
        await loadReservations();
        setTimeout(() => setToast(''), 4000);
      } catch (err) {
        alert(err.message || 'Failed to vacate slot');
      }
    }
  };

  const filtered = reservations.filter((r) => {
    if (filter === 'active') return r.status === 'reserved' || r.status === 'occupied';
    if (filter === 'past') return r.status === 'completed' || r.status === 'expired' || r.status === 'cancelled';
    return true;
  });

  return (
    <div>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1>My Reservations</h1>
          <p>Review current and past campus parking slot reservations.</p>
        </div>

        <Link to="/slots" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <i className="fa-solid fa-plus"></i>
          <span>Book New Slot</span>
        </Link>
      </div>

      {toast && (
        <div className="alert-success" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <i className="fa-solid fa-circle-check" style={{ color: '#16a34a' }}></i>
            {toast}
          </span>
          <button type="button" className="btn btn-sm" onClick={() => setToast('')}>Dismiss</button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="toolbar">
        <button
          type="button"
          className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({reservations.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${filter === 'active' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('active')}
        >
          Active / Upcoming
        </button>
        <button
          type="button"
          className={`btn btn-sm ${filter === 'past' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('past')}
        >
          Past / Cancelled
        </button>
      </div>

      {loading ? (
        <div className="card empty">
          <i className="fa-solid fa-circle-notch fa-spin" style={{ fontSize: '1.8rem', color: 'var(--primary, #b91c1c)', marginBottom: '12px' }}></i>
          <p>Loading reservations from campus database...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card empty">
          <p>No reservations found for this filter.</p>
          <Link to="/slots" className="btn btn-primary" style={{ marginTop: '12px', display: 'inline-block' }}>
            Browse Available Slots
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {filtered.map((res) => {
            const badgeStyle = STATUS_COLORS[res.status] || STATUS_COLORS.reserved;

            return (
              <div key={res.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '10px',
                    background: '#fee2e2',
                    color: 'var(--primary, #b91c1c)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '1.1rem'
                  }}>
                    <i className="fa-solid fa-square-parking" style={{ fontSize: '1.3rem' }}></i>
                    <span style={{ fontSize: '0.8rem', marginTop: '2px' }}>{res.slot_code || 'SLOT'}</span>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                      <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Slot {res.slot_code || res.slot_id}</h3>
                      <span
                        className="badge"
                        style={{
                          backgroundColor: badgeStyle.bg,
                          color: badgeStyle.text,
                          border: `1px solid ${badgeStyle.border}`
                        }}
                      >
                        {badgeStyle.label}
                      </span>
                    </div>

                    <div style={{ color: '#64748b', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <i className="fa-regular fa-calendar-days" style={{ color: 'var(--primary, #b91c1c)' }}></i>
                      <span><strong>{new Date(res.start_time).toLocaleDateString()}</strong> • {new Date(res.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(res.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>

                    <div style={{ color: '#475569', fontSize: '0.84rem', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <i className="fa-solid fa-car-side" style={{ color: '#64748b' }}></i>
                      <span>Vehicle: <strong>{res.plate_number ? `${res.plate_number} (${res.vehicle_type || 'Vehicle'})` : 'Registered Vehicle'}</strong></span>
                      {res.zone_name && <span style={{ color: '#94a3b8' }}>• {res.zone_name}</span>}
                    </div>

                    {res.status === 'reserved' && (
                      <div style={{ color: '#b45309', fontSize: '0.8rem', fontWeight: 600, marginTop: '4px' }}>
                        ⏳ Arrive by: {new Date(new Date(res.start_time).getTime() + (res.leeway_minutes || 15) * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (15m leeway)
                      </div>
                    )}
                    {res.status === 'expired' && (
                      <div style={{ color: '#b91c1c', fontSize: '0.8rem', fontWeight: 600, marginTop: '4px' }}>
                        ⚠️ Forfeited: Leeway grace period passed without arrival
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {res.status === 'reserved' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{
                          background: '#dcfce7',
                          color: '#166534',
                          border: '1px solid #86efac',
                          fontWeight: 700
                        }}
                        onClick={() => handleOccupy(res.id, res.slot_code)}
                        title="Confirm that you have arrived and occupied this slot"
                      >
                        <i className="fa-solid fa-square-check" style={{ marginRight: '6px' }}></i>
                        Confirm Occupied
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleCancel(res.id)}
                      >
                        <i className="fa-solid fa-ban" style={{ marginRight: '4px' }}></i>
                        Cancel
                      </button>
                    </>
                  )}

                  {res.status === 'occupied' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => handleVacate(res.id, res.slot_code)}
                      title="Confirm that you have vacated this parking slot so it becomes available"
                    >
                      <i className="fa-solid fa-right-from-bracket" style={{ marginRight: '6px' }}></i>
                      Confirm Left (Vacate Slot)
                    </button>
                  )}

                  {res.status === 'completed' && (
                    <span style={{ fontSize: '0.82rem', color: '#16a34a', fontWeight: 600 }}>
                      <i className="fa-solid fa-circle-check" style={{ marginRight: '4px' }}></i>
                      Slot Vacated & Available
                    </span>
                  )}

                  {(res.status === 'expired' || res.status === 'cancelled') && (
                    <Link
                      to={`/disputes?type=reservation_expired&ref=${res.id}&new=true`}
                      className="btn btn-sm"
                      style={{ background: '#f1f5f9', color: '#475569', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <i className="fa-solid fa-scale-balanced" /> Dispute with Admin
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
