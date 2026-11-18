import { useState, useEffect } from 'react';
import { userApi } from '../services/api';
import './student.css';

const VEHICLE_ICONS = {
  car: <i className="fa-solid fa-car" aria-hidden="true" />,
  motorcycle: <i className="fa-solid fa-motorcycle" aria-hidden="true" />,
  bicycle: <i className="fa-solid fa-bicycle" aria-hidden="true" />,
  pwd: <i className="fa-solid fa-wheelchair" aria-hidden="true" />
};

export default function FindParking() {
  const [zones, setZones] = useState([]);
  const [slots, setSlots] = useState([]);
  const [userVehicles, setUserVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [campusFilter, setCampusFilter] = useState('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [selectedZone, setSelectedZone] = useState(null);
  const [reservingSlot, setReservingSlot] = useState(null);
  const [reservationForm, setReservationForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    startTime: '08:00',
    endTime: '12:00',
    vehicleId: ''
  });
  const [successToast, setSuccessToast] = useState('');
  const [errorToast, setErrorToast] = useState('');

  async function loadData() {
    try {
      const [zonesRes, slotsRes, vehiclesRes] = await Promise.all([
        userApi.getZones(),
        userApi.getSlots(),
        userApi.getMyVehicles()
      ]);

      if (zonesRes?.zones) {
        setZones(zonesRes.zones);
        if (zonesRes.zones.length > 0 && !selectedZone) {
          setSelectedZone(zonesRes.zones[0].id);
        }
      }
      if (slotsRes?.slots) setSlots(slotsRes.slots);
      if (vehiclesRes?.vehicles) {
        setUserVehicles(vehiclesRes.vehicles);
        const verified = vehiclesRes.vehicles.find(v => (v.verification_status || '').toLowerCase() === 'verified');
        if (verified) {
          setReservationForm(prev => ({ ...prev, vehicleId: String(verified.id) }));
        } else if (vehiclesRes.vehicles.length) {
          setReservationForm(prev => ({ ...prev, vehicleId: String(vehiclesRes.vehicles[0].id) }));
        }
      }
    } catch (err) {
      console.error('Failed to load parking data from database:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;
    async function fetchData() {
      try {
        const [zonesRes, slotsRes, vehiclesRes] = await Promise.all([
          userApi.getZones(),
          userApi.getSlots(),
          userApi.getMyVehicles()
        ]);
        if (ignore) return;
        if (zonesRes?.zones) {
          setZones(zonesRes.zones);
          if (zonesRes.zones.length > 0 && !selectedZone) {
            setSelectedZone(zonesRes.zones[0].id);
          }
        }
        if (slotsRes?.slots) setSlots(slotsRes.slots);
        if (vehiclesRes?.vehicles) {
          setUserVehicles(vehiclesRes.vehicles);
          const verified = vehiclesRes.vehicles.find(v => (v.verification_status || '').toLowerCase() === 'verified');
          if (verified) {
            setReservationForm(prev => ({ ...prev, vehicleId: String(verified.id) }));
          } else if (vehiclesRes.vehicles.length) {
            setReservationForm(prev => ({ ...prev, vehicleId: String(vehiclesRes.vehicles[0].id) }));
          }
        }
      } catch (err) {
        console.error('Failed to load parking data from database:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchData();
    return () => { ignore = true; };
  }, [selectedZone]);

  // Filtered zones
  const filteredZones = zones.filter((z) => {
    const matchSearch = (z.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (z.location || '').toLowerCase().includes(search.toLowerCase());
    const matchType = vehicleFilter === 'all' || (z.vehicle_type || '').toLowerCase() === vehicleFilter.toLowerCase();
    const matchCampus = campusFilter === 'all' ||
      (z.name || '').toLowerCase().includes(campusFilter.toLowerCase()) ||
      (z.location || '').toLowerCase().includes(campusFilter.toLowerCase());
    return matchSearch && matchType && matchCampus;
  });

  const getZoneSlots = (zoneId) => slots.filter((s) => s.zone_id === zoneId);

  const handleConfirmReservation = async (e) => {
    e.preventDefault();
    if (!reservingSlot) return;

    if (!reservationForm.vehicleId) {
      setErrorToast('Please select a verified vehicle first.');
      return;
    }

    try {
      const startDateTime = new Date(`${reservationForm.date}T${reservationForm.startTime}:00`);
      let endDateTime = new Date(`${reservationForm.date}T${reservationForm.endTime}:00`);

      // If user selected an end time earlier than start time (e.g., parking overnight), treat it as next day
      if (endDateTime <= startDateTime) {
        endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
      }

      const diffMs = endDateTime.getTime() - startDateTime.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);

      if (diffHours <= 0) {
        setErrorToast('End time must be after start time.');
        return;
      }

      if (diffHours > 24) {
        setErrorToast(`Reservation duration is ${diffHours.toFixed(1)} hours. The maximum allowed is 24 hours.`);
        return;
      }

      await userApi.createReservation({
        vehicle_id: parseInt(reservationForm.vehicleId, 10),
        slot_id: reservingSlot.id,
        start_time: startDateTime.toISOString(),
        end_time: endDateTime.toISOString(),
      });

      window.dispatchEvent(new Event('reservationChange'));
      setSuccessToast(`Slot ${reservingSlot?.slot_code || ''} successfully reserved in PostgreSQL!`);
      setReservingSlot(null);
      await loadData();
      setTimeout(() => setSuccessToast(''), 5000);
    } catch (err) {
      setErrorToast(err.message || 'Failed to reserve slot');
      setTimeout(() => setErrorToast(''), 5000);
    }
  };

  const selectedZoneObj = zones.find(z => z.id === selectedZone);

  return (
    <div>
      <div className="page-head">
        <h1>Find Campus Parking</h1>
        <p>Explore designated parking zones, inspect live slot availability in PostgreSQL, and book your spot.</p>
      </div>

      {loading && (
        <div style={{ color: 'var(--text-soft, #64748b)', padding: '12px 0' }}>
          <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: '8px' }} />
          Loading parking data...
        </div>
      )}

      {successToast && (
        <div className="alert-success">
          <span><i className="fa-solid fa-circle-check" style={{ marginRight: '6px' }}></i> {successToast}</span>
          <button type="button" className="btn btn-sm" onClick={() => setSuccessToast('')}>Dismiss</button>
        </div>
      )}

      {errorToast && (
        <div className="alert alert-error" style={{ marginBottom: '16px' }}>
          <span><i className="fa-solid fa-circle-exclamation" style={{ marginRight: '6px' }}></i> {errorToast}</span>
          <button type="button" className="btn btn-sm" onClick={() => setErrorToast('')}>Dismiss</button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search by zone name or building..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: '280px' }}
        />

        <select value={campusFilter} onChange={(e) => setCampusFilter(e.target.value)}>
          <option value="all">All Campuses</option>
          <option value="Campus A">Campus A (Main Grounds)</option>
          <option value="Campus B">Campus B (External Grounds)</option>
        </select>

        <select value={vehicleFilter} onChange={(e) => setVehicleFilter(e.target.value)}>
          <option value="all">All Vehicle Types</option>
          <option value="car">Car (4-Wheels)</option>
          <option value="motorcycle">Motorcycle</option>
          <option value="bicycle">Bicycle</option>
          <option value="pwd">PWD Accessible</option>
        </select>

        <span className="push" style={{ color: 'var(--text-soft, #64748b)', fontSize: '0.9rem' }}>
          Showing <strong>{filteredZones.length}</strong> zone{filteredZones.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Zones Grid */}
      <div className="zone-grid">
        {filteredZones.map((zone) => {
          const zoneSlots = getZoneSlots(zone.id);
          const activeSlots = zoneSlots.filter((s) => s.status === 'active');
          const isSelected = selectedZone === zone.id;
          const pctAvailable = zoneSlots.length ? Math.round((activeSlots.length / zoneSlots.length) * 100) : 0;

          return (
            <div
              key={zone.id}
              className="card"
              style={{
                borderColor: isSelected ? 'var(--primary, #b91c1c)' : '#e2e8f0',
                borderWidth: isSelected ? '2px' : '1px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <span style={{ fontSize: '1.6rem', color: 'var(--primary, #b91c1c)' }}>
                    {VEHICLE_ICONS[(zone.vehicle_type || '').toLowerCase()] || <i className="fa-solid fa-square-parking" />}
                  </span>
                  <span className={`badge ${zone.is_active ? 'badge-admin' : 'badge-student'}`}>
                    {zone.is_active ? 'Open' : 'Closed'}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 6px 0', fontSize: '1.15rem' }}>{zone.name}</h3>
                <p style={{ margin: '0 0 12px 0', color: 'var(--text-soft, #64748b)', fontSize: '0.88rem' }}>
                  <i className="fa-solid fa-location-dot" style={{ marginRight: '6px' }}></i>
                  {zone.location}
                </p>

                <div style={{ margin: '12px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 600 }}>
                    <span style={{ color: '#166534' }}>{activeSlots.length} available</span>
                    <span style={{ color: 'var(--text-soft, #64748b)' }}>{zoneSlots.length} total slots</span>
                  </div>
                  <div className="bar" style={{ marginTop: '6px' }}>
                    <div style={{ width: `${pctAvailable}%`, backgroundColor: '#16a34a' }} />
                  </div>
                </div>
              </div>

              <button
                type="button"
                className={`btn ${isSelected ? 'btn-primary' : ''}`}
                style={{ width: '100%', marginTop: '12px' }}
                onClick={() => setSelectedZone(isSelected ? null : zone.id)}
              >
                {isSelected ? 'Hide Slots' : `View Slots (${activeSlots.length} Available)`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Expanded Slot Selection Area */}
      {selectedZone && (
        <div className="card" style={{ marginTop: '24px', borderColor: 'var(--primary, #b91c1c)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.25rem' }}>
                Slots in {selectedZoneObj?.name}
              </h2>
              <p style={{ margin: 0, color: 'var(--text-soft, #64748b)', fontSize: '0.88rem' }}>
                Click on any active slot to make a reservation.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedZone(null)}
            >
              Close Slots
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '12px' }}>
            {getZoneSlots(selectedZone).map(slot => (
              <button
                key={slot.id}
                type="button"
                disabled={slot.status !== 'active'}
                onClick={() => setReservingSlot(slot)}
                style={{
                  padding: '16px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid',
                  borderColor: slot.status === 'active' ? '#86efac' : '#e2e8f0',
                  background: slot.status === 'active' ? '#f0fdf4' : '#f8fafc',
                  cursor: slot.status === 'active' ? 'pointer' : 'not-allowed',
                  textAlign: 'center'
                }}
              >
                <strong style={{ display: 'block', fontSize: '1.1rem', color: 'var(--text-main, #0f172a)' }}>
                  {slot.slot_code}
                </strong>
                <span style={{ fontSize: '0.75rem', color: slot.status === 'active' ? '#166534' : '#64748b', fontWeight: 600 }}>
                  {slot.status === 'active' ? 'Available' : slot.status}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reservation Dialog Modal */}
      {reservingSlot && (
        <div className="modal-backdrop" onClick={() => setReservingSlot(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Reserve Slot {reservingSlot.slot_code}</h2>
              <button className="btn btn-sm" onClick={() => setReservingSlot(null)}>Close</button>
            </div>

            <form onSubmit={handleConfirmReservation}>
              <div className="field">
                <label>Date</label>
                <input
                  type="date"
                  value={reservationForm.date}
                  onChange={(e) => setReservationForm({ ...reservationForm, date: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="field">
                  <label>Start Time</label>
                  <input
                    type="time"
                    value={reservationForm.startTime}
                    onChange={(e) => setReservationForm({ ...reservationForm, startTime: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>End Time (Expires)</label>
                  <input
                    type="time"
                    value={reservationForm.endTime}
                    onChange={(e) => setReservationForm({ ...reservationForm, endTime: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ margin: '-6px 0 14px', fontSize: '0.8rem', color: '#64748b' }}>
                <i className="fa-regular fa-clock" style={{ marginRight: '5px', color: 'var(--primary, #b91c1c)' }}></i>
                Quick duration presets (max 24h):{' '}
                {[1, 2, 4, 8, 12, 24].map(h => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      const [sh, sm] = reservationForm.startTime.split(':').map(Number);
                      const sDate = new Date();
                      sDate.setHours(sh || 8, sm || 0, 0, 0);
                      const eDate = new Date(sDate.getTime() + h * 60 * 60 * 1000);
                      const pad = (n) => String(n).padStart(2, '0');
                      setReservationForm({
                        ...reservationForm,
                        endTime: `${pad(eDate.getHours())}:${pad(eDate.getMinutes())}`
                      });
                    }}
                    style={{
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '4px',
                      padding: '2px 7px',
                      margin: '0 3px',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    +{h}h
                  </button>
                ))}
              </div>

              <div className="field">
                <label>Verified Vehicle</label>
                <select
                  value={reservationForm.vehicleId}
                  onChange={(e) => setReservationForm({ ...reservationForm, vehicleId: e.target.value })}
                  required
                >
                  <option value="">Choose vehicle</option>
                  {userVehicles.map(v => (
                    <option
                      key={v.id}
                      value={v.id}
                      disabled={(v.verification_status || '').toLowerCase() !== 'verified'}
                    >
                      {v.plate_number} &bull; {v.model || v.vehicle_type} &bull; {(v.verification_status || 'Pending').toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-actions" style={{ marginTop: '20px' }}>
                <button type="button" className="btn" onClick={() => setReservingSlot(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Confirm Reservation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
