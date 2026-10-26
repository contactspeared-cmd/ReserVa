import { useState, useEffect } from 'react';
import { getVehicles, saveVehicles, vehicleIcon, formatDate, getVehicleName } from './vehicleStore';
import { adminApi } from '../../services/api';
import './parkwise.css';

export default function AdminVehicleVerification() {
  const [vehicles, setVehicles] = useState(getVehicles);
  const [statusFilter, setStatusFilter] = useState('All');
  const [rejectModalVehicleId, setRejectModalVehicleId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const syncVehicles = () => {
    setVehicles(getVehicles());
  };

  useEffect(() => {
    window.addEventListener('storage', syncVehicles);
    return () => window.removeEventListener('storage', syncVehicles);
  }, []);

  // Fetch real vehicles from backend if available
  useEffect(() => {
    let isMounted = true;
    async function loadLiveVehicles() {
      try {
        const res = await adminApi.getAllVehicles();
        if (isMounted && res?.vehicles && res.vehicles.length > 0) {
          const mapped = res.vehicles.map(v => {
            const rawStatus = (v.verification_status || 'Pending').toLowerCase();
            const statusCapitalized = rawStatus === 'verified' ? 'Verified' : rawStatus === 'rejected' ? 'Rejected' : 'Pending';
            return {
              id: v.id,
              type: v.vehicle_type ? (v.vehicle_type.charAt(0).toUpperCase() + v.vehicle_type.slice(1)) : 'Sedan',
              make: v.model ? v.model.trim().split(/\s+/)[0] : 'Vehicle',
              model: v.model ? (v.model.trim().split(/\s+/).slice(1).join(' ') || v.model.trim()) : '',
              color: 'Campus Registered',
              plate: v.plate_number,
              owner: v.owner_name || 'Campus Member',
              documentRef: `ORCR-${v.id}`,
              status: statusCapitalized,
              reason: v.rejection_reason || '',
              createdAt: v.created_at || new Date().toISOString()
            };
          });
          setVehicles(mapped);
          saveVehicles(mapped);
        }
      } catch (err) {
        console.warn('Backend vehicles unreachable, using local store:', err.message);
      }
    }
    loadLiveVehicles();
    return () => { isMounted = false; };
  }, []);

  const pendingCount = vehicles.filter((v) => v.status === 'Pending').length;
  const verifiedCount = vehicles.filter((v) => v.status === 'Verified').length;
  const rejectedCount = vehicles.filter((v) => v.status === 'Rejected').length;

  const filtered = vehicles.filter((v) =>
    statusFilter === 'All' ? true : v.status === statusFilter
  );

  const handleApprove = async (id) => {
    const updated = vehicles.map((v) => {
      if (v.id === id) {
        return {
          ...v,
          status: 'Verified',
          reason: '',
          reviewedAt: new Date().toISOString()
        };
      }
      return v;
    });
    setVehicles(updated);
    saveVehicles(updated);

    try {
      await adminApi.verifyVehicle(id);
    } catch (err) {
      console.warn('Could not persist verification to backend:', err.message);
    }
  };

  const openRejectModal = (id) => {
    setRejectModalVehicleId(id);
    setRejectReason('');
  };

  const closeRejectModal = () => {
    setRejectModalVehicleId(null);
    setRejectReason('');
  };

  const handleConfirmReject = async () => {
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      alert('Please enter a rejection reason.');
      return;
    }
    const updated = vehicles.map((v) => {
      if (v.id === rejectModalVehicleId) {
        return {
          ...v,
          status: 'Rejected',
          reason: trimmed,
          reviewedAt: new Date().toISOString()
        };
      }
      return v;
    });
    setVehicles(updated);
    saveVehicles(updated);

    const vehicleIdToReject = rejectModalVehicleId;
    closeRejectModal();

    try {
      await adminApi.rejectVehicle(vehicleIdToReject, trimmed);
    } catch (err) {
      console.warn('Could not persist rejection to backend:', err.message);
    }
  };

  const handleDelete = async (id, plate) => {
    if (!window.confirm(`Are you sure you want to permanently delete vehicle entry "${plate}" from the database?`)) {
      return;
    }
    const updated = vehicles.filter((v) => v.id !== id);
    setVehicles(updated);
    saveVehicles(updated);

    try {
      await adminApi.deleteVehicle(id);
    } catch (err) {
      console.error('Failed to delete vehicle entry from backend:', err);
      alert(err.message || 'Failed to delete vehicle entry');
    }
  };

  return (
    <section className="vehicle-verification-section parkwise-page" style={{ minHeight: 'auto', background: 'transparent' }}>
      <header className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div className="eyebrow" style={{ color: 'var(--primary, #b91c1c)', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '6px' }}>
            <i className="fa-solid fa-shield-halved" style={{ marginRight: '6px' }}></i> Administration / Review Queue
          </div>
          <h1 style={{ margin: '0 0 4px', fontSize: '1.75rem', fontWeight: 800 }}>Vehicle Verification</h1>
          <p style={{ margin: 0, color: 'var(--text-soft, #64748b)' }}>Review vehicle submissions before parking reservations.</p>
        </div>
        <span className="online-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', border: '1px solid #fca5a5', background: 'var(--primary-soft, #fff1f2)', borderRadius: '30px', padding: '8px 14px', color: 'var(--primary, #b91c1c)', fontSize: '11px', fontWeight: 700 }}>
          <i className="fa-solid fa-circle-check" style={{ fontSize: '12px' }}></i> ADMIN REVIEW QUEUE
        </span>
      </header>

      <section className="stats-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="card stat">
          <span style={{ display: 'block', color: 'var(--text-soft, #64748b)', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
            <i className="fa-solid fa-clock" style={{ color: '#b45309', marginRight: '6px' }}></i> Awaiting Review
          </span>
          <strong style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-main, #0f172a)' }}>{pendingCount}</strong>
        </div>
        <div className="card stat">
          <span style={{ display: 'block', color: 'var(--text-soft, #64748b)', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
            <i className="fa-solid fa-circle-check" style={{ color: '#15803d', marginRight: '6px' }}></i> Verified Vehicles
          </span>
          <strong style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-main, #0f172a)' }}>{verifiedCount}</strong>
        </div>
        <div className="card stat">
          <span style={{ display: 'block', color: 'var(--text-soft, #64748b)', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
            <i className="fa-solid fa-circle-xmark" style={{ color: '#dc2626', marginRight: '6px' }}></i> Rejected Vehicles
          </span>
          <strong style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--text-main, #0f172a)' }}>{rejectedCount}</strong>
        </div>
      </section>

      <div className="card panel" style={{ marginBottom: '24px' }}>
        <div className="panel-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '20px' }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700 }}>Submitted Vehicles</h2>
            <p className="muted small" style={{ margin: 0, color: 'var(--text-soft, #64748b)', fontSize: '0.85rem' }}>Review the vehicle specifications and ownership details.</p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ minWidth: '160px' }}
          >
            <option value="All">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Verified">Verified</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="vehicle-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filtered.map((vehicle) => (
            <article className="vehicle-card" key={vehicle.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', padding: '16px 20px', border: '1px solid var(--border, #e2e8f0)', borderRadius: '8px', background: '#ffffff' }}>
              <div className="vehicle-info" style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0, flex: 1 }}>
                <div className="vehicle-icon" style={{ width: '48px', height: '48px', display: 'grid', placeItems: 'center', flexShrink: 0, border: '1px solid var(--border, #e2e8f0)', borderRadius: '8px', background: 'var(--n100, #f1f5f9)', fontSize: '22px', color: 'var(--primary, #b91c1c)' }}>
                  {vehicleIcon(vehicle.type)}
                </div>

                <div>
                  <div className="vehicle-name" style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main, #0f172a)', marginBottom: '4px' }}>
                    {getVehicleName(vehicle)}
                  </div>

                  <p style={{ margin: '0 0 6px' }}>
                    <span className="plate" style={{ border: '1px solid var(--border, #e2e8f0)', background: 'var(--n100, #f1f5f9)', color: 'var(--text-main, #0f172a)', borderRadius: '4px', padding: '3px 8px', fontSize: '11px', fontWeight: 800, letterSpacing: '0.5px' }}>
                      {vehicle.plate}
                    </span>
                  </p>

                  <span className={`status ${vehicle.status.toLowerCase()}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 9px', borderRadius: '20px', fontSize: '11px', fontWeight: 700 }}>
                    {vehicle.status}
                  </span>

                  <div className="vehicle-meta" style={{ color: 'var(--text-soft, #64748b)', fontSize: '12px', lineHeight: 1.6, marginTop: '8px' }}>
                    <strong>Type:</strong> {vehicle.type} &bull; <strong>Color:</strong> {vehicle.color}<br />
                    <strong>Registered owner:</strong> {vehicle.owner}<br />
                    <strong>Document reference:</strong> {vehicle.documentRef}<br />
                    <strong>Submitted:</strong> {formatDate(vehicle.createdAt)}
                    {vehicle.reason && (
                      <div style={{ marginTop: '4px', color: 'var(--danger, #dc2626)', fontWeight: 600 }}>
                        <i className="fa-solid fa-circle-exclamation" style={{ marginRight: '4px' }}></i>
                        Rejection reason: {vehicle.reason}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="admin-buttons" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={vehicle.status === 'Verified'}
                  onClick={() => handleApprove(vehicle.id)}
                  style={{ minHeight: '38px', padding: '8px 16px' }}
                >
                  <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
                  Verify
                </button>

                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={vehicle.status === 'Rejected'}
                  onClick={() => openRejectModal(vehicle.id)}
                  style={{ minHeight: '38px', padding: '8px 16px' }}
                >
                  <i className="fa-solid fa-circle-xmark" aria-hidden="true"></i>
                  Reject
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={() => handleDelete(vehicle.id, vehicle.plate)}
                  title="Delete this vehicle entry"
                  style={{
                    minHeight: '38px',
                    padding: '8px 14px',
                    background: '#fee2e2',
                    color: '#b91c1c',
                    border: '1px solid #fca5a5'
                  }}
                >
                  <i className="fa-solid fa-trash-can" aria-hidden="true"></i>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="empty-state" style={{ textAlign: 'center', padding: '48px 16px' }}>
            <div className="empty-symbol" style={{ color: 'var(--primary, #b91c1c)', fontSize: '36px', marginBottom: '12px' }}>
              <i className="fa-solid fa-clipboard-check"></i>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.1rem', fontWeight: 700 }}>No submissions found</h3>
            <p className="muted" style={{ margin: 0, color: 'var(--text-soft, #64748b)', fontSize: '0.9rem' }}>Try selecting a different filter or wait for campus submissions.</p>
          </div>
        )}
      </div>

      <div className="notice" style={{ padding: '14px 18px', border: '1px solid var(--border, #e2e8f0)', borderRadius: '8px', background: '#ffffff', color: 'var(--text-soft, #64748b)', fontSize: '12px', lineHeight: 1.6 }}>
        <strong style={{ color: 'var(--primary, #b91c1c)' }}>
          <i className="fa-solid fa-circle-info" style={{ marginRight: '6px' }}></i> Review Policy:
        </strong> Ensure vehicle plate and owner identity match valid university credentials before granting reservation approval.
      </div>

      {rejectModalVehicleId && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeRejectModal();
          }}
        >
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="rejectTitle">
            <div className="modal-head">
              <h2 id="rejectTitle" style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                <i className="fa-solid fa-triangle-exclamation" style={{ color: 'var(--danger, #dc2626)', marginRight: '8px' }}></i>
                Reject Vehicle
              </h2>
              <button className="btn btn-sm" onClick={closeRejectModal} aria-label="Close">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <p className="muted" style={{ margin: '0 0 16px', color: 'var(--text-soft, #64748b)', fontSize: '0.875rem' }}>
              Enter a clear reason explaining what needs to be corrected.
            </p>

            <label htmlFor="rejectReason" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 700, marginBottom: '6px' }}>
              Rejection Reason *
            </label>
            <textarea
              id="rejectReason"
              rows={4}
              maxLength={300}
              placeholder="Explain what needs to be corrected (e.g. invalid OR/CR image, mismatched plate number)..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              autoFocus
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border, #e2e8f0)', fontFamily: 'inherit', fontSize: '0.9rem' }}
            />

            <div className="form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button
                type="button"
                className="btn"
                onClick={closeRejectModal}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: 'var(--danger, #dc2626)', borderColor: 'var(--danger, #dc2626)' }}
                onClick={handleConfirmReject}
              >
                <i className="fa-solid fa-circle-xmark" aria-hidden="true" style={{ marginRight: '6px' }}></i>
                Confirm Rejection
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
