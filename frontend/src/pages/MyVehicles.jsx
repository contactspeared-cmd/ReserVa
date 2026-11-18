import { useState, useEffect } from 'react';
import { userApi } from '../services/api';
import './student.css';

const VEHICLE_TYPES = [
  { value: 'car', label: 'Four-Wheeler / Car', icon: 'fa-car' },
  { value: 'motorcycle', label: 'Motorcycle / Scooter', icon: 'fa-motorcycle' },
  { value: 'bicycle', label: 'Bicycle / E-Bike', icon: 'fa-bicycle' },
  { value: 'pwd', label: 'PWD Accessible Vehicle', icon: 'fa-wheelchair' },
];

const STATUS_COLORS = {
  verified: { bg: '#dcfce7', text: '#15803d', border: '#86efac', label: 'Verified' },
  pending: { bg: '#fef3c7', text: '#b45309', border: '#fde68a', label: 'Pending Review' },
  rejected: { bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5', label: 'Rejected' },
};

function getVehicleIcon(type) {
  const t = (type || '').toLowerCase();
  if (t === 'motorcycle') return 'fa-solid fa-motorcycle';
  if (t === 'bicycle') return 'fa-solid fa-bicycle';
  if (t === 'pwd') return 'fa-solid fa-wheelchair';
  return 'fa-solid fa-car';
}

export default function MyVehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState({
    plate_number: '',
    vehicle_type: 'car',
    model: '',
  });
  const [toast, setToast] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadVehicles = async () => {
    try {
      const data = await userApi.getMyVehicles();
      setVehicles(data.vehicles || []);
    } catch (err) {
      console.error('Failed to load user vehicles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function fetchVehicles() {
      try {
        const data = await userApi.getMyVehicles();
        if (!ignore) {
          setVehicles(data.vehicles || []);
        }
      } catch (err) {
        console.error('Failed to load user vehicles:', err);
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    fetchVehicles();
    return () => { ignore = true; };
  }, []);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userApi.addVehicle({
        plate_number: form.plate_number.toUpperCase().trim(),
        vehicle_type: form.vehicle_type,
        model: form.model.trim(),
      });
      setShowAddModal(false);
      setForm({ plate_number: '', vehicle_type: 'car', model: '' });
      setToast(`Vehicle ${form.plate_number.toUpperCase()} submitted for admin verification!`);
      await loadVehicles();
      setTimeout(() => setToast(''), 6000);
    } catch (err) {
      alert(err.message || 'Failed to register vehicle');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, plate) => {
    if (!window.confirm(`Are you sure you want to delete vehicle ${plate}? This entry will be removed from your profile and database.`)) {
      return;
    }
    try {
      await userApi.deleteVehicle(id);
      setToast(`Vehicle ${plate} deleted successfully.`);
      await loadVehicles();
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      alert(err.message || 'Failed to delete vehicle');
    }
  };

  return (
    <div>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1>My Registered Vehicles</h1>
          <p>Manage your campus parking permits and register additional vehicles.</p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          onClick={() => setShowAddModal(true)}
        >
          <i className="fa-solid fa-plus"></i>
          <span>Register New Vehicle</span>
        </button>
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

      {loading ? (
        <div className="card empty">
          <i className="fa-solid fa-circle-notch fa-spin" style={{ fontSize: '1.8rem', color: 'var(--primary, #b91c1c)', marginBottom: '12px' }}></i>
          <p>Loading your vehicles from campus database...</p>
        </div>
      ) : vehicles.length === 0 ? (
        <div className="card empty">
          <i className="fa-solid fa-car-side" style={{ fontSize: '2.5rem', color: '#94a3b8', marginBottom: '12px' }}></i>
          <p>No vehicles registered yet.</p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: '14px' }}
            onClick={() => setShowAddModal(true)}
          >
            Register Your First Vehicle
          </button>
        </div>
      ) : (
        <div className="vehicle-grid">
          {vehicles.map((v) => {
            const statusKey = (v.verification_status || 'pending').toLowerCase();
            const badgeStyle = STATUS_COLORS[statusKey] || STATUS_COLORS.pending;

            return (
              <div key={v.id} className="card vehicle-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--primary, #b91c1c)',
                    fontSize: '1.4rem'
                  }}>
                    <i className={getVehicleIcon(v.vehicle_type)}></i>
                  </div>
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

                <h2 style={{ margin: '0 0 4px 0', fontSize: '1.35rem', letterSpacing: '0.04em', textAlign: 'left' }}>
                  {v.plate_number}
                </h2>
                <div style={{ color: '#475569', fontSize: '0.92rem', marginBottom: '12px' }}>
                  {v.model || 'Standard Model'}
                </div>

                <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px', fontSize: '0.82rem', color: '#64748b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Vehicle Type: <strong style={{ textTransform: 'capitalize', color: '#334155' }}>{v.vehicle_type}</strong></span>
                  <button
                    type="button"
                    onClick={() => handleDelete(v.id, v.plate_number)}
                    title="Delete vehicle registration"
                    style={{
                      background: '#fee2e2',
                      color: '#b91c1c',
                      border: '1px solid #fca5a5',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <i className="fa-solid fa-trash-can"></i>
                    <span>Delete</span>
                  </button>
                </div>

                {statusKey === 'rejected' && v.rejection_reason && (
                  <div className="rejection-notice" style={{ marginTop: '10px', padding: '8px 12px', background: '#fee2e2', borderRadius: '6px', color: '#b91c1c', fontSize: '0.82rem' }}>
                    <strong>Verification Rejected:</strong>
                    <div style={{ marginTop: '2px' }}>{v.rejection_reason}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Vehicle Modal */}
      {showAddModal && (
        <div className="reserve-modal" onClick={() => setShowAddModal(false)}>
          <div className="reserve-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', textAlign: 'left' }}>
                Register Campus Vehicle
              </h2>
              <button type="button" className="btn btn-sm" onClick={() => setShowAddModal(false)}>✕</button>
            </div>

            <form onSubmit={handleAddSubmit}>
              <div className="field">
                <label>Plate Number / Conduction Sticker</label>
                <input
                  type="text"
                  placeholder="e.g. ABC 1234 or MV 8899"
                  required
                  value={form.plate_number}
                  onChange={(e) => setForm({ ...form, plate_number: e.target.value })}
                />
              </div>

              <div className="field">
                <label>Vehicle Type</label>
                <select
                  value={form.vehicle_type}
                  onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>Model / Description (Make, Model, Color)</label>
                <input
                  type="text"
                  placeholder="e.g. Toyota Vios Silver"
                  required
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button type="button" className="btn" onClick={() => setShowAddModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit for Verification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
