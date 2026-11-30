import { useState, useEffect } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { PageHead, Search, Button, Badge, EmptyState } from '../components/common/UIComponents';
import { Icon } from '../components/common/Icons';
import { userApi } from '../services/api';

export default function SlotsPage({ openModal: propOpenModal }) {
  const outletCtx = useOutletContext();
  const openModal = propOpenModal || outletCtx?.openModal;

  const [slots, setSlots] = useState([]);
  const [zonesList, setZonesList] = useState(["All zones"]);
  const [activeReservation, setActiveReservation] = useState(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [zone, setZone] = useState("All zones");
  const [vehicleType, setVehicleType] = useState("All vehicle types");
  const [statusFilter, setStatusFilter] = useState("Available");
  const [view, setView] = useState("list");

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [slotsData, zonesData, resData] = await Promise.allSettled([
          userApi.getSlots(),
          userApi.getZones(),
          userApi.getMyReservations(),
        ]);

        if (!isMounted) return;

        if (resData.status === 'fulfilled' && resData.value?.reservations) {
          const active = resData.value.reservations.find(r => ['reserved', 'occupied'].includes((r.status || '').toLowerCase()));
          setActiveReservation(active || null);
        }

        if (zonesData.status === 'fulfilled' && zonesData.value?.zones) {
          const names = ["All zones", ...zonesData.value.zones.map(z => z.name)];
          setZonesList(names);
        }

        if (slotsData.status === 'fulfilled' && slotsData.value?.slots) {
          const mapped = slotsData.value.slots.map(s => {
            const vType = s.vehicle_type ? (s.vehicle_type.charAt(0).toUpperCase() + s.vehicle_type.slice(1)) : 'Car';
            const normStatus = (s.status || 'available').toLowerCase();

            return {
              id: s.slot_code,
              slotDbId: s.id,
              zone: s.zone_name || 'Campus Zone',
              location: s.location || s.zone_name || 'Campus Area',
              type: vType,
              status: normStatus
            };
          });
          setSlots(mapped);
        }
      } catch (err) {
        console.error('Failed to load slots from database:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();

    // Listen for reservation changes and periodically sync with database
    const handleSync = () => loadData();
    window.addEventListener('reservationChange', handleSync);
    window.addEventListener('storage', handleSync);
    window.addEventListener('focus', handleSync);
    const interval = setInterval(loadData, 4000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('reservationChange', handleSync);
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('focus', handleSync);
    };
  }, []);

  const filtered = slots.filter((slot) => {
    const matchesQuery = (slot.id + " " + slot.zone + " " + slot.location)
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesZone = zone === "All zones" || slot.zone.startsWith(zone);
    const matchesVehicle = vehicleType === "All vehicle types" || slot.type.toLowerCase() === vehicleType.toLowerCase();
    const matchesStatus = statusFilter === "All statuses" || slot.status.toLowerCase() === statusFilter.toLowerCase();
    return matchesQuery && matchesZone && matchesVehicle && matchesStatus;
  });

  const availableCount = filtered.filter((s) => s.status === "available").length;

  return (
    <div className="page-container">
      <PageHead
        eyebrow="LIVE AVAILABILITY"
        title="Available Parking Slots"
        description="Find and reserve a slot for your verified vehicle."
      />

      {activeReservation && (
        <div style={{ background: "#fff1f2", border: "1px solid #fecaca", padding: "14px 18px", borderRadius: "8px", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <strong style={{ color: "#991b1b", display: "flex", alignItems: "center", gap: "6px" }}>
              <i className="fa-solid fa-shield-halved" /> Anti-Spam Policy: Active Reservation in Progress
            </strong>
            <p style={{ margin: "4px 0 0 0", fontSize: "0.86rem", color: "#7f1d1d" }}>
              You currently hold an active booking for <strong>Slot {activeReservation.slot_code || activeReservation.slot_id}</strong> (Status: {activeReservation.status?.toUpperCase()}). To prevent slot hoarding, only 1 active reservation per user is allowed.
            </p>
          </div>
          <Link to="/reservations" className="button" style={{ background: "#b91c1c", color: "#fff", textDecoration: "none", fontSize: "0.85rem", padding: "8px 14px", borderRadius: "6px" }}>
            View My Booking
          </Link>
        </div>
      )}

      <div className="toolbar">
        <Search
          placeholder="Search slot number or zone"
          value={query}
          onChange={setQuery}
        />
        <div className="desktop-filters">
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {zonesList.map(z => (
              <option key={z}>{z}</option>
            ))}
          </select>
          <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
            <option>All vehicle types</option>
            <option>Car</option>
            <option>Motorcycle</option>
            <option>Bicycle</option>
            <option>PWD</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option>Available</option>
            <option>All statuses</option>
            <option>Reserved</option>
            <option>Occupied</option>
          </select>
          {(zone !== "All zones" || vehicleType !== "All vehicle types" || statusFilter !== "Available") && (
            <button
              type="button"
              onClick={() => {
                setZone("All zones");
                setVehicleType("All vehicle types");
                setStatusFilter("Available");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        <Button
          variant="secondary"
          icon="filter"
          className="mobile-filter"
          onClick={() => openModal?.("filters")}
        >
          Filters
        </Button>
        <div className="view-toggle">
          <button
            type="button"
            className={view === "list" ? "active" : ""}
            onClick={() => setView("list")}
            aria-label="List view"
          >
            <Icon name="menu" size={17} />
          </button>
          <button
            type="button"
            className={view === "grid" ? "active" : ""}
            onClick={() => setView("grid")}
            aria-label="Grid view"
          >
            <Icon name="grid" size={17} />
          </button>
        </div>
      </div>

      <div className="live-row">
        <span className="live-indicator">
          <i />
          {loading ? 'Fetching from database...' : 'Updated just now'}
        </span>
        <span>{availableCount} slots available</span>
      </div>

      {filtered.length ? (
        <div className={view === "grid" ? "slot-grid" : "table-card"}>
          <table className={view === "grid" ? "grid-table" : ""}>
            <thead>
              <tr>
                <th>Zone</th>
                <th>Location</th>
                <th>Slot number</th>
                <th>Vehicle type</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((slot) => (
                <tr key={slot.id} className={slot.id === "A-01" ? "row-changed" : ""}>
                  <td data-label="Zone">
                    <strong>{slot.zone}</strong>
                  </td>
                  <td data-label="Location">{slot.location}</td>
                  <td data-label="Slot">
                    <span className="slot-number">{slot.id}</span>
                  </td>
                  <td data-label="Vehicle">{slot.type}</td>
                  <td data-label="Status">
                    <Badge status={slot.status} />
                  </td>
                  <td data-label="Action">
                    <Button
                      disabled={slot.status !== "available"}
                      onClick={() => openModal?.("reserve", slot.id)}
                    >
                      Reserve
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={loading ? "Loading slots from database..." : "No slots match your filters"}
          text={loading ? "Connecting to PostgreSQL..." : "Try changing or clearing your current filters."}
          action="Clear filters"
          onClick={() => {
            setZone("All zones");
            setVehicleType("All vehicle types");
            setStatusFilter("All statuses");
            setQuery("");
          }}
        />
      )}
    </div>
  );
}
