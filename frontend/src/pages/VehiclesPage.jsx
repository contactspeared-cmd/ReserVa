import { useState, useEffect } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { PageHead, Button, Badge, Field, SelectField } from '../components/common/UIComponents';
import { Icon } from '../components/common/Icons';
import { userApi } from '../services/api';

export default function VehiclesPage({ showToast: propShowToast }) {
  const outletCtx = useOutletContext();
  const showToast = propShowToast || outletCtx?.showToast;

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [vehicleType, setVehicleType] = useState("Car");

  async function loadVehicles() {
    try {
      const res = await userApi.getMyVehicles();
      if (res?.vehicles) {
        const mapped = res.vehicles.map(v => ({
          id: v.id,
          plate: v.plate_number,
          type: v.vehicle_type ? (v.vehicle_type.charAt(0).toUpperCase() + v.vehicle_type.slice(1)) : 'Car',
          model: v.model || 'Vehicle',
          date: v.created_at ? new Date(v.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Today',
          status: (v.verification_status || 'pending').toLowerCase(),
          reason: v.rejection_reason || ""
        }));
        setRows(mapped);
      }
    } catch (err) {
      console.error('Failed to load user vehicles from database:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;
    async function fetchVehicles() {
      try {
        const res = await userApi.getMyVehicles();
        if (ignore) return;
        if (res?.vehicles) {
          const mapped = res.vehicles.map(v => ({
            id: v.id,
            plate: v.plate_number,
            type: v.vehicle_type ? (v.vehicle_type.charAt(0).toUpperCase() + v.vehicle_type.slice(1)) : 'Car',
            model: v.model || 'Vehicle',
            date: v.created_at ? new Date(v.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Today',
            status: (v.verification_status || 'pending').toLowerCase(),
            reason: v.rejection_reason || ""
          }));
          setRows(mapped);
        }
      } catch (err) {
        console.error('Failed to load user vehicles from database:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchVehicles();
    return () => { ignore = true; };
  }, []);

  const handleAdd = async (event) => {
    event.preventDefault();
    if (!plate.trim()) return;

    setSubmitting(true);
    try {
      const res = await userApi.addVehicle({
        plate_number: plate.trim().toUpperCase(),
        vehicle_type: vehicleType.toLowerCase(),
        model: model.trim() || (vehicleType === "Car" ? "Toyota Vios" : "Honda Click")
      });

      if (res?.vehicle) {
        showToast?.("Vehicle submitted for verification to PostgreSQL.");
        setPlate("");
        setModel("");
        await loadVehicles();
      }
    } catch (err) {
      showToast?.(err.message || 'Failed to submit vehicle', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, plateNum) => {
    if (!window.confirm(`Are you sure you want to delete vehicle ${plateNum}? This will remove it from campus records.`)) {
      return;
    }
    try {
      await userApi.deleteVehicle(id);
      showToast?.(`Vehicle ${plateNum} deleted successfully.`);
      await loadVehicles();
    } catch (err) {
      showToast?.(err.message || 'Failed to delete vehicle', true);
    }
  };

  return (
    <div className="page-container">
      <PageHead
        eyebrow="VEHICLE MANAGEMENT"
        title="My Vehicles"
        description="Register your vehicles and track their verification status in PostgreSQL."
      />

      <div className="split-layout">
        <section className="panel form-panel">
          <div className="section-head">
            <span className="section-icon">
              <Icon name="car" />
            </span>
            <div>
              <h3>Add new vehicle</h3>
              <p>Submit registration documents for campus parking approval.</p>
            </div>
          </div>

          <form onSubmit={handleAdd} className="stack-form">
            <Field
              label="Plate number"
              placeholder="e.g. ABC 1234"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              required
            />
            <Field
              label="Make and model"
              placeholder="e.g. Toyota Vios 2022"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
            <SelectField
              label="Vehicle type"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              options={["Car", "Motorcycle", "Bicycle", "PWD"]}
            />
            <div className="field">
              <label htmlFor="file-upload">Upload OR/CR document</label>
              <div className="file-dropzone">
                <input id="file-upload" type="file" />
                <Icon name="upload" />
                <span>Choose a scan or drag document here</span>
                <small>PNG, JPG or PDF up to 5MB</small>
              </div>
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting to database...' : 'Submit for verification'}
            </Button>
          </form>
        </section>

        <section className="panel">
          <div className="section-head">
            <span className="section-icon">
              <Icon name="shield" />
            </span>
            <div>
              <h3>Registered vehicles ({rows.length})</h3>
              <p>Track administrator approvals for parking access.</p>
            </div>
          </div>

          <div className="table-card table-flush">
            <table>
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Plate number</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th style={{ width: '80px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id || row.plate}>
                    <td data-label="Vehicle">
                      <strong>{row.model}</strong>
                      <span className="table-meta">{row.type}</span>
                    </td>
                    <td data-label="Plate">{row.plate}</td>
                    <td data-label="Submitted">{row.date}</td>
                    <td data-label="Status">
                      <Badge status={row.status} />
                      {row.status === "rejected" && row.reason && (
                        <small className="status-note">{row.reason}</small>
                      )}
                      {row.status === "rejected" && (
                        <div style={{ marginTop: '6px' }}>
                          <Link
                            to={`/disputes?type=vehicle_rejection&ref=${row.id}&new=true`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              color: '#b91c1c',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              textDecoration: 'none'
                            }}
                          >
                            <i className="fa-solid fa-scale-balanced" /> Dispute Rejection
                          </Link>
                        </div>
                      )}
                    </td>
                    <td data-label="Action" style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleDelete(row.id, row.plate)}
                        title="Delete vehicle registration"
                        style={{
                          background: '#fee2e2',
                          color: '#b91c1c',
                          border: '1px solid #fca5a5',
                          borderRadius: '6px',
                          padding: '6px 10px',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.85rem',
                          fontWeight: 600
                        }}
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && !loading && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-soft, #64748b)' }}>
                      No vehicles registered yet. Add your first vehicle using the form.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
