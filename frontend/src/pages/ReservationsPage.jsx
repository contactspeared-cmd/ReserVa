import { useState, useEffect } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { PageHead, Badge, Button } from '../components/common/UIComponents';
import { userApi } from '../services/api';

export default function ReservationsPage({ openModal: propOpenModal }) {
  const outletCtx = useOutletContext();
  const openModal = propOpenModal || outletCtx?.openModal;

  const [tab, setTab] = useState("All");
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);

  function mapReservation(r) {
    const startTime = r.start_time ? new Date(r.start_time) : new Date();
    const leewayMin = r.leeway_minutes || 15;
    const leewayEnd = new Date(startTime.getTime() + leewayMin * 60 * 1000);
    const durationMin = r.parking_duration_minutes || (r.end_time ? Math.round((new Date(r.end_time) - startTime) / 60000) : 60);

    return {
      id: r.id,
      slot: r.slot_code || 'A-01',
      zone: r.zone_name || 'Campus Zone',
      plate: r.plate_number || 'N/A',
      startTime,
      leewayEnd,
      durationMin,
      reserved: startTime.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      expires: r.end_time ? new Date(r.end_time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Later',
      status: (r.status || 'reserved').toLowerCase()
    };
  }

  async function loadReservations() {
    try {
      const res = await userApi.getMyReservations();
      if (res?.reservations) {
        setMine(res.reservations.map(mapReservation));
      }
    } catch (err) {
      console.error('Failed to load reservations from database:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;
    async function fetchReservations() {
      try {
        const res = await userApi.getMyReservations();
        if (ignore) return;
        if (res?.reservations) {
          setMine(res.reservations.map(mapReservation));
        }
      } catch (err) {
        console.error('Failed to load reservations from database:', err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchReservations();
    return () => { ignore = true; };
  }, []);

  const handleOccupy = async (id) => {
    try {
      await userApi.occupyReservation(id);
      window.dispatchEvent(new Event('reservationChange'));
      await loadReservations();
    } catch (err) {
      alert(err.message || 'Failed to confirm occupation');
    }
  };

  const handleVacate = async (id) => {
    if (window.confirm('Have you left the slot? Confirming will make this slot available for others.')) {
      try {
        await userApi.vacateReservation(id);
        window.dispatchEvent(new Event('reservationChange'));
        await loadReservations();
      } catch (err) {
        alert(err.message || 'Failed to vacate slot');
      }
    }
  };

  const rows = tab === "All" ? mine : mine.filter((row) => row.status.toLowerCase() === tab.toLowerCase());

  return (
    <div className="page-container">
      <PageHead
        eyebrow="RESERVATION HISTORY"
        title="My Reservations"
        description="Review current parking sessions and past reservations recorded in PostgreSQL."
      />

      <div className="tabs">
        {["All", "Reserved", "Occupied", "Expired", "Cancelled"].map((item) => (
          <button
            key={item}
            type="button"
            className={tab === item ? "active" : ""}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="table-card">
        <table>
          <thead>
            <tr>
              <th>Zone / Slot</th>
              <th>Vehicle plate</th>
              <th>Date reserved</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label="Slot">
                  <strong>Slot {row.slot}</strong>
                  <span className="table-meta">{row.zone}</span>
                </td>
                <td data-label="Plate">
                  <strong>{row.plate}</strong>
                  <span className="table-meta">Stay: {row.durationMin} mins</span>
                </td>
                <td data-label="Reserved">
                  <span>{row.reserved}</span>
                  {row.status === "reserved" ? (
                    <span className="table-meta" style={{ color: "#b45309", fontWeight: 600 }}>
                      ⏳ Arrive by: {row.leewayEnd.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (15m leeway)
                    </span>
                  ) : (
                    <span className="table-meta">Expires: {row.expires}</span>
                  )}
                </td>
                <td data-label="Status">
                  <Badge status={row.status} />
                  {row.status === "expired" && (
                    <div style={{ fontSize: "0.7rem", color: "#dc2626", marginTop: "2px" }}>
                      No-Show (Leeway passed)
                    </div>
                  )}
                </td>
                <td data-label="Action">
                  {row.status === "reserved" && (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Button
                        size="sm"
                        onClick={() => handleOccupy(row.id)}
                        title="Confirm that you have parked in this slot"
                      >
                        Occupy Slot
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openModal ? openModal("cancel", row.id) : (window.confirm("Cancel reservation?") && userApi.cancelReservation(row.id).then(loadReservations))}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                  {row.status === "occupied" && (
                    <Button
                      size="sm"
                      onClick={() => handleVacate(row.id)}
                      title="Confirm that you have vacated this slot"
                    >
                      Vacate Slot
                    </Button>
                  )}
                  {row.status === "completed" && (
                    <span className="table-meta" style={{ color: '#16a34a', fontWeight: 600 }}>Vacated</span>
                  )}
                  {(row.status === "expired" || row.status === "cancelled") && (
                    <Link
                      to={`/disputes?type=reservation_expired&ref=${row.id}&new=true`}
                      className="btn btn-secondary"
                      style={{ fontSize: "0.78rem", padding: "4px 10px", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                      title="File an appeal with admin if this cancellation/expiration was an error"
                    >
                      <i className="fa-solid fa-scale-balanced" /> Dispute
                    </Link>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && !loading && (
              <tr>
                <td colSpan="5" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-soft, #64748b)' }}>
                  No reservations found for this filter in the database.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
