import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { PageHead, Badge, Button } from '../components/common/UIComponents';
// TEMP-MOCK: replace with API call
import { figmaReservations } from '../mockData';

export default function ReservationsPage({ openModal: propOpenModal }) {
  const outletCtx = useOutletContext();
  const openModal = propOpenModal || outletCtx?.openModal;

  const [tab, setTab] = useState("All");

  // TEMP-MOCK: replace with API call
  const mine = figmaReservations;

  const rows = tab === "All" ? mine : mine.filter((row) => row.status.toLowerCase() === tab.toLowerCase());

  return (
    <div className="page-container">
      <PageHead
        eyebrow="RESERVATION HISTORY"
        title="My Reservations"
        description="Review current parking sessions and past reservations."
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
              <tr
                key={row.slot + row.status}
                className={row.status === "expired" ? "row-muted" : ""}
              >
                <td data-label="Slot">
                  <strong>
                    {row.slot.startsWith("A")
                      ? "Zone A - Main Gate"
                      : "Zone B - Library"}
                  </strong>
                  <small>Slot {row.slot}</small>
                </td>
                <td data-label="Vehicle">{row.plate}</td>
                <td data-label="Reserved">{row.reserved}</td>
                <td data-label="Status">
                  <Badge status={row.status} />
                </td>
                <td data-label="Action">
                  {row.status === "reserved" ? (
                    <Button
                      variant="danger"
                      onClick={() => openModal?.("cancel", row.slot)}
                    >
                      Cancel
                    </Button>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
