import { Modal, Button, Badge, Field, SelectField } from './UIComponents';
import { Icon } from './Icons';

export function ModalContent({ kind, data, close, showToast, navigate }) {
  if (kind === "reserve") {
    return (
      <Modal
        title="Reserve parking slot"
        subtitle="Confirm the slot and choose a verified vehicle."
        close={close}
      >
        <div className="reservation-summary">
          <span className="section-icon">
            <Icon name="parking" />
          </span>
          <div>
            <small>Zone A - Main Gate</small>
            <strong>Slot {data || "A-01"}</strong>
          </div>
          <Badge status="available" />
        </div>
        <SelectField
          label="Vehicle"
          options={[
            "ABC 1234 · Toyota Vios · Verified",
            "XYZ 567 · Honda Click · Pending (Unavailable)",
          ]}
        />
        <div className="info-note">
          <Icon name="shield" size={17} />
          Only verified vehicles can be used for reservations.
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              close();
              showToast?.(`Slot ${data || "A-01"} reserved successfully.`);
              if (navigate) {
                window.setTimeout(() => navigate("/reservations"), 700);
              }
            }}
          >
            Confirm reservation
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "cancel") {
    return (
      <Modal
        title="Cancel this reservation?"
        subtitle="Your slot will become available to other campus users."
        close={close}
      >
        <div className="reservation-summary danger-summary">
          <span className="section-icon">
            <Icon name="parking" />
          </span>
          <div>
            <small>Zone A - Main Gate</small>
            <strong>Slot {data}</strong>
          </div>
        </div>
        <p className="modal-copy">
          This action cannot be undone. You can make a new reservation later if a slot is available.
        </p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Keep it
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              close();
              showToast?.("Reservation cancelled.");
            }}
          >
            Cancel reservation
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "zone") {
    return (
      <Modal
        title={data ? "Edit parking zone" : "Add parking zone"}
        subtitle="Configure the zone details and capacity."
        close={close}
      >
        <div className="form-grid">
          <Field
            label="Zone name"
            defaultValue={data || ""}
            placeholder="e.g. Zone C - Gymnasium"
          />
          <Field
            label="Location"
            defaultValue={data ? "Main Gate, East Entrance" : ""}
            placeholder="Describe the campus location"
          />
          <Field
            label="Capacity"
            type="number"
            defaultValue={data ? "20" : ""}
            placeholder="0"
          />
          <SelectField label="Vehicle type" options={["Car", "Motorcycle"]} />
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              close();
              showToast?.(`Zone ${data ? "updated" : "created"}.`);
            }}
          >
            Save zone
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "slot") {
    return (
      <Modal
        title={data ? "Edit parking slot" : "Add parking slot"}
        subtitle="Assign this slot to a parking zone."
        close={close}
      >
        <SelectField
          label="Parking zone"
          options={["Zone A - Main Gate", "Zone B - Library"]}
        />
        <Field
          label="Slot number"
          defaultValue={data || ""}
          placeholder="e.g. A-05"
        />
        <label className="toggle-field">
          <div>
            <strong>Active slot</strong>
            <small>Available slots can receive reservations.</small>
          </div>
          <span className="switch">
            <input type="checkbox" defaultChecked />
            <span />
          </span>
        </label>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              close();
              showToast?.(`Slot ${data ? "updated" : "created"}.`);
            }}
          >
            Save slot
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "delete") {
    const isReserved = String(data || "").includes("reserved");
    return (
      <Modal
        title={`Delete this ${String(data || "").includes("zone") ? "zone" : "slot"}?`}
        subtitle="This action cannot be undone."
        close={close}
      >
        <div className="delete-icon">
          <Icon name="trash" size={24} />
        </div>
        {isReserved && (
          <div className="alert alert-error">
            This slot has an active reservation and cannot be deleted.
          </div>
        )}
        <p className="modal-copy">
          All associated information will be permanently removed from WMSU ReserVa.
        </p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={isReserved}
            onClick={() => {
              close();
              showToast?.("Item deleted.");
            }}
          >
            Delete permanently
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "review") {
    return (
      <Modal
        title="Review vehicle"
        subtitle="Verify the vehicle information against the submitted document."
        close={close}
        wide
      >
        <div className="review-grid">
          <div>
            <div className="detail-grid">
              <span>
                <small>Owner</small>
                <strong>{data === "XYZ 567" ? "Maria Santos" : "Juan Dela Cruz"}</strong>
              </span>
              <span>
                <small>Plate number</small>
                <strong>{data || "ABC 1234"}</strong>
              </span>
              <span>
                <small>Vehicle</small>
                <strong>Toyota Vios · Car</strong>
              </span>
              <span>
                <small>Submitted</small>
                <strong>Sep 22, 2025</strong>
              </span>
            </div>
            <Field
              label="Rejection reason"
              placeholder="Required when rejecting a vehicle"
            />
          </div>
          <div className="document-preview">
            <Icon name="upload" size={28} />
            <strong>OR/CR Document</strong>
            <span>registration-document.pdf</span>
            <button type="button">Preview document</button>
          </div>
        </div>
        <div className="modal-actions">
          <Button
            variant="danger"
            onClick={() => {
              close();
              showToast?.("Vehicle rejected with reason.");
            }}
          >
            Reject
          </Button>
          <Button
            onClick={() => {
              close();
              showToast?.("Vehicle verified successfully.");
            }}
          >
            Approve vehicle
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "status") {
    return (
      <Modal
        title="Update reservation status"
        subtitle={`Reservation for slot ${data}`}
        close={close}
      >
        <div className="status-transition">
          <div>
            <small>Current status</small>
            <Badge status="reserved" />
          </div>
          <Icon name="chevron" />
          <SelectField
            label="New status"
            options={["Occupied", "Expired", "Cancelled"]}
          />
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              close();
              showToast?.("Reservation status updated.");
            }}
          >
            Confirm update
          </Button>
        </div>
      </Modal>
    );
  }

  if (kind === "filters") {
    return (
      <Modal
        title="Filter parking slots"
        subtitle="Narrow results by parking details."
        close={close}
      >
        <SelectField
          label="Zone"
          options={["All zones", "Zone A - Main Gate", "Zone B - Library"]}
        />
        <SelectField
          label="Vehicle type"
          options={["All types", "Car", "Motorcycle"]}
        />
        <SelectField
          label="Status"
          options={["All statuses", "Available", "Reserved", "Occupied"]}
        />
        <div className="modal-actions">
          <Button variant="secondary" onClick={close}>
            Clear all
          </Button>
          <Button onClick={close}>Show slots</Button>
        </div>
      </Modal>
    );
  }

  return null;
}
