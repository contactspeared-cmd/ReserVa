import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useParking } from "../components/ParkingContext";
import { StatusBadge } from "../components/ui";
import { getVehicles } from "./vehicles/vehicleStore";
import { adminApi } from "../services/api";

export default function Dashboard() {
  const { zones, slots, reservations, slotStatus, getSlot, refreshData } = useParking();
  const [vehicles, setVehicles] = useState(getVehicles);
  const [statsData, setStatsData] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      try {
        const [statsRes, vehRes] = await Promise.allSettled([
          adminApi.getStats(),
          adminApi.getAllVehicles(),
        ]);

        if (!isMounted) return;

        if (statsRes.status === 'fulfilled' && statsRes.value?.stats) {
          setStatsData(statsRes.value);
        }

        if (vehRes.status === 'fulfilled' && vehRes.value?.vehicles) {
          setVehicles(vehRes.value.vehicles);
        }

        if (typeof refreshData === 'function') {
          refreshData();
        }
      } catch (err) {
        console.error('Failed to load admin dashboard data:', err);
      }
    }

    loadDashboardData();

    // Auto-sync whenever a reservation changes or window regains focus, and poll every 4s
    const handleSync = () => loadDashboardData();
    window.addEventListener('reservationChange', handleSync);
    window.addEventListener('storage', handleSync);
    window.addEventListener('focus', handleSync);
    const interval = setInterval(loadDashboardData, 4000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('reservationChange', handleSync);
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('focus', handleSync);
    };
  }, [refreshData]);

  const count = (s) => slots.filter((x) => slotStatus(x.id) === s).length;
  const expired = reservations.filter((r) => r.status === "expired").length;

  const handleDeleteVehicle = async (id, plate) => {
    if (!window.confirm(`Are you sure you want to delete vehicle entry "${plate}"?`)) {
      return;
    }
    try {
      await adminApi.deleteVehicle(id);
      setVehicles((prev) => prev.filter((v) => v.id !== id));
    } catch (err) {
      alert(err.message || 'Failed to delete vehicle entry');
    }
  };

  const pendingVehicles = vehicles.filter((v) => {
    const s = (v.status || v.verification_status || '').toLowerCase();
    return s === 'pending';
  });

  const totalSlots = statsData?.stats?.totalSlots ?? slots.length;
  const availableSlots = statsData?.stats?.available ?? count("available");
  const reservedSlots = statsData?.stats?.reserved ?? count("reserved");
  const occupiedSlots = statsData?.stats?.occupied ?? count("occupied");
  const expiredSlots = statsData?.stats?.expired ?? expired;

  const stats = [
    { label: "Total slots", value: totalSlots, icon: "fa-square-parking", color: "var(--primary, #b91c1c)" },
    { label: "Available", value: availableSlots, icon: "fa-circle-check", color: "#15803d" },
    { label: "Reserved", value: reservedSlots, icon: "fa-clock", color: "#b45309" },
    { label: "Occupied", value: occupiedSlots, icon: "fa-car-side", color: "#dc2626" },
    { label: "Expired", value: expiredSlots, icon: "fa-triangle-exclamation", color: "#64748b" },
    { label: "Pending Vehicles", value: pendingVehicles.length, icon: "fa-id-card", color: "#b45309", link: "/admin/vehicles" },
  ];

  const recentList = statsData?.recentReservations || [...reservations].slice(-5).reverse();
  const pendingQueue = pendingVehicles.slice(0, 4);

  return (
    <section>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>Dashboard</h1>
          <p>Live overview of campus parking availability and vehicle review queues.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/admin/reports" className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.875rem' }}>
            <i className="fa-solid fa-chart-column" style={{ marginRight: '6px' }}></i>
            Parking Reports
          </Link>
          <Link to="/admin/vehicles" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.875rem' }}>
            <i className="fa-solid fa-car-side" style={{ marginRight: '6px' }}></i>
            Review Vehicles ({pendingVehicles.length})
          </Link>
        </div>
      </div>

      <div className="stats" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
        {stats.map((s) => (
          <div className="card stat" key={s.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ margin: 0 }}>{s.label}</span>
              <i className={`fa-solid ${s.icon}`} style={{ color: s.color, fontSize: '1.1rem' }} aria-hidden="true" />
            </div>
            <strong>{s.value}</strong>
            {s.link && (
              <Link to={s.link} style={{ fontSize: '0.78rem', color: 'var(--primary, #b91c1c)', textDecoration: 'none', fontWeight: 600, marginTop: '6px', display: 'inline-block' }}>
                Open queue &rarr;
              </Link>
            )}
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>
            <i className="fa-solid fa-chart-simple" style={{ color: 'var(--primary, #b91c1c)', marginRight: '8px' }}></i>
            Zone usage
          </h3>
          {(statsData?.zoneUsage || zones).length === 0 && <p className="empty">No zones yet.</p>}
          {(statsData?.zoneUsage || zones).map((z) => {
            const name = z.name;
            const vType = z.vehicleType || z.vehicle_type || 'Car';
            const inUse = z.inUse ?? slots.filter((s) => s.zoneId === z.id && slotStatus(s.id) !== "available").length;
            const total = z.slotsCount ?? slots.filter((s) => s.zoneId === z.id).length;
            const pct = z.pct ?? (total ? Math.round((inUse / total) * 100) : 0);
            return (
              <div className="usage" key={z.id}>
                <div className="usage-row">
                  <span>{name} <small>({vType})</small></span>
                  <span>{inUse}/{total} in use</span>
                </div>
                <div className="bar"><div style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ margin: 0 }}>
              <i className="fa-solid fa-clock-rotate-left" style={{ color: 'var(--primary, #b91c1c)', marginRight: '8px' }}></i>
              Recent reservations
            </h3>
            <Link to="/admin/reservations" style={{ fontSize: '0.8rem', color: 'var(--primary, #b91c1c)', textDecoration: 'none', fontWeight: 600 }}>
              View all &rarr;
            </Link>
          </div>
          <table className="data">
            <thead>
              <tr><th>User</th><th>Slot</th><th>Status</th></tr>
            </thead>
            <tbody>
              {recentList.map((r) => (
                <tr key={r.id}>
                  <td>{r.user_name || r.user || 'Campus User'}</td>
                  <td>{r.slot_code || getSlot(r.slotId)?.code || '-'}</td>
                  <td><StatusBadge status={r.status} /></td>
                </tr>
              ))}
              {recentList.length === 0 && (
                <tr>
                  <td colSpan="3" style={{ textAlign: 'center', color: 'var(--text-soft, #64748b)', padding: '16px' }}>
                    No recent reservations.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vehicle Verification section as part of the admin dashboard */}
      <div className="card" style={{ marginTop: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 700 }}>
              <i className="fa-solid fa-shield-halved" style={{ color: 'var(--primary, #b91c1c)', marginRight: '8px' }}></i>
              Vehicle Verification Queue
            </h3>
            <p style={{ margin: 0, color: 'var(--text-soft, #64748b)', fontSize: '0.875rem' }}>
              Pending submissions awaiting university permit approval.
            </p>
          </div>
          <Link to="/admin/vehicles" className="btn btn-sm btn-primary">
            <i className="fa-solid fa-arrow-up-right-from-square" style={{ marginRight: '6px' }}></i>
            Manage All ({vehicles.length})
          </Link>
        </div>

        {pendingQueue.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 16px', color: 'var(--text-soft, #64748b)', fontSize: '0.9rem' }}>
            <i className="fa-solid fa-circle-check" style={{ color: '#15803d', fontSize: '1.8rem', display: 'block', marginBottom: '8px' }}></i>
            All submitted vehicles have been reviewed!
          </div>
        ) : (
          <table className="data">
            <thead>
              <tr>
                <th>Plate</th>
                <th>Owner</th>
                <th>Model</th>
                <th>Type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingQueue.map((v) => (
                <tr key={v.id}>
                  <td><strong>{v.plate || v.plate_number}</strong></td>
                  <td>{v.owner || v.owner_name || 'Campus Member'}</td>
                  <td>{v.model || v.make || 'Vehicle'}</td>
                  <td>{v.type || v.vehicle_type || 'Car'}</td>
                  <td>
                    <span className="badge badge-reserved">
                      <i className="fa-solid fa-clock" style={{ marginRight: '4px', fontSize: '10px' }}></i>
                      Pending
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <Link to="/admin/vehicles" className="btn btn-sm" style={{ padding: '4px 10px', fontSize: '0.8rem' }}>
                        <i className="fa-solid fa-magnifying-glass" style={{ marginRight: '4px' }}></i>
                        Review
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => handleDeleteVehicle(v.id, v.plate || v.plate_number)}
                        title="Delete vehicle entry"
                        style={{ padding: '4px 8px', fontSize: '0.8rem', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', cursor: 'pointer' }}
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
