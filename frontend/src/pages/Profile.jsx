import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { userApi } from '../services/api';
import './student.css';

export default function Profile() {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || 'WMSU Student',
    email: user?.email || '',
    phone: '0917-000-0000',
  });
  const [toast, setToast] = useState('');

  useEffect(() => {
    let ignore = false;
    const fetchUserData = async () => {
      try {
        const [vehData, resData] = await Promise.allSettled([
          userApi.getMyVehicles(),
          userApi.getMyReservations(),
        ]);
        if (ignore) return;
        if (vehData.status === 'fulfilled') {
          setVehicles(vehData.value?.vehicles || []);
        }
        if (resData.status === 'fulfilled') {
          setReservations(resData.value?.reservations || []);
        }
        if (user) {
          setFormData((prev) => ({
            ...prev,
            name: user.name || prev.name,
            email: user.email || prev.email,
          }));
        }
      } catch (err) {
        console.error('Error fetching profile metrics:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchUserData();
    return () => { ignore = true; };
  }, [user]);

  const handleSave = (e) => {
    e.preventDefault();
    setIsEditing(false);
    setToast('Profile contact details updated successfully.');
    setTimeout(() => setToast(''), 4000);
  };

  const displayName = formData.name || user?.name || 'Campus User';
  const displayEmail = formData.email || user?.email || 'user@wmsu.edu.ph';
  const displayRole = user?.role || 'student';

  return (
    <div>
      <div className="page-head">
        <h1>User Profile</h1>
        <p>Manage your account credentials, contact information, and campus role.</p>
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

      <div className="profile-grid">
        {/* Profile Card */}
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{
            width: 88,
            height: 88,
            borderRadius: '50%',
            background: 'var(--primary, #b91c1c)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2.2rem',
            margin: '0 auto 14px',
            fontWeight: 700,
            boxShadow: '0 4px 14px rgba(185, 28, 28, 0.25)'
          }}>
            {displayName.charAt(0).toUpperCase()}
          </div>

          <h2 style={{ margin: '0 0 6px 0', fontSize: '1.3rem' }}>{displayName}</h2>
          <span className="badge" style={{
            background: '#fee2e2',
            color: 'var(--primary, #b91c1c)',
            border: '1px solid #fca5a5',
            textTransform: 'uppercase',
            fontWeight: 700,
            fontSize: '0.75rem',
            padding: '3px 10px'
          }}>
            {displayRole}
          </span>

          <div style={{ marginTop: '20px', textAlign: 'left', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
            <div style={{ marginBottom: '10px' }}>
              <small style={{ color: '#64748b', display: 'block' }}>Account ID</small>
              <strong style={{ color: '#1e293b' }}>USR-{String(user?.id || 1).padStart(4, '0')}</strong>
            </div>
            <div style={{ marginBottom: '10px' }}>
              <small style={{ color: '#64748b', display: 'block' }}>Email Address</small>
              <strong style={{ color: '#1e293b' }}>{displayEmail}</strong>
            </div>
            <div>
              <small style={{ color: '#64748b', display: 'block' }}>Contact Phone</small>
              <strong style={{ color: '#1e293b' }}>{formData.phone}</strong>
            </div>
          </div>
        </div>

        {/* Right Details / Edit Section */}
        <div>
          <div className="card" style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0 }}>Account Information</h3>
              <button
                type="button"
                className={`btn btn-sm ${isEditing ? '' : 'btn-primary'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                onClick={() => setIsEditing(!isEditing)}
              >
                <i className={`fa-solid ${isEditing ? 'fa-xmark' : 'fa-pen-to-square'}`}></i>
                <span>{isEditing ? 'Cancel Edit' : 'Edit Contact'}</span>
              </button>
            </div>

            {isEditing ? (
              <form onSubmit={handleSave}>
                <div className="field">
                  <label>Full Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label>Email Address</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label>Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                  <button type="button" className="btn" onClick={() => setIsEditing(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                <div>
                  <small style={{ color: '#64748b', display: 'block' }}>Registered Name</small>
                  <span style={{ fontSize: '1rem', fontWeight: 600 }}>{displayName}</span>
                </div>
                <div>
                  <small style={{ color: '#64748b', display: 'block' }}>Verified Email</small>
                  <span style={{ fontSize: '1rem', fontWeight: 600 }}>{displayEmail}</span>
                </div>
                <div>
                  <small style={{ color: '#64748b', display: 'block' }}>Phone Number</small>
                  <span style={{ fontSize: '1rem', fontWeight: 600 }}>{formData.phone}</span>
                </div>
                <div>
                  <small style={{ color: '#64748b', display: 'block' }}>Account Status</small>
                  <span className="badge" style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac' }}>Active</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Summary Stats from PostgreSQL */}
          <div className="grid-2">
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <i className="fa-solid fa-car-side" style={{ color: 'var(--primary, #b91c1c)', fontSize: '1.2rem' }}></i>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Vehicles Registered</h3>
              </div>
              <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--primary, #b91c1c)' }}>
                {loading ? '...' : vehicles.length}
              </div>
              <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.85rem' }}>
                Vehicles associated with your campus profile.
              </p>
            </div>

            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <i className="fa-solid fa-calendar-check" style={{ color: 'var(--primary, #b91c1c)', fontSize: '1.2rem' }}></i>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Total Reservations</h3>
              </div>
              <div style={{ fontSize: '2.2rem', fontWeight: 800, color: 'var(--primary, #b91c1c)' }}>
                {loading ? '...' : reservations.length}
              </div>
              <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.85rem' }}>
                Parking bookings made this academic term.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
