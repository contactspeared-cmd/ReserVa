import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { PageHead, Button, Badge, Field, SelectField } from '../components/common/UIComponents';
import { Icon } from '../components/common/Icons';
// TEMP-MOCK: replace with API call
import { figmaVehicles } from '../mockData';

export default function VehiclesPage({ openModal: propOpenModal, showToast: propShowToast }) {
  const outletCtx = useOutletContext();
  const openModal = propOpenModal || outletCtx?.openModal;
  const showToast = propShowToast || outletCtx?.showToast;

  // TEMP-MOCK: replace with API call
  const [rows, setRows] = useState(figmaVehicles);
  const [plate, setPlate] = useState("");
  const [model, setModel] = useState("");
  const [vehicleType, setVehicleType] = useState("Car");

  const handleAdd = (event) => {
    event.preventDefault();
    if (!plate.trim()) return;

    const newVehicle = {
      owner: "Juan Dela Cruz",
      plate: plate.trim().toUpperCase(),
      type: vehicleType,
      model: model.trim() || (vehicleType === "Car" ? "Toyota Vios" : "Honda Click"),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      status: "pending",
      reason: "",
    };

    setRows([newVehicle, ...rows]);
    setPlate("");
    setModel("");
    showToast?.("Vehicle submitted for verification.");
  };

  return (
    <div className="page-container">
      <PageHead
        eyebrow="VEHICLE MANAGEMENT"
        title="My Vehicles"
        description="Register your vehicles and track their verification status."
      />

      <div className="split-layout">
        <section className="panel form-panel">
          <div className="section-head">
            <span className="section-icon">
              <Icon name="car" />
            </span>
            <div>
              <h2>Add a vehicle</h2>
              <p>Use the details shown on your registration.</p>
            </div>
          </div>
          <form onSubmit={handleAdd}>
            <Field
              label="Plate number"
              placeholder="e.g. ABC 1234"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              required
            />
            <SelectField
              label="Vehicle type"
              options={["Car", "Motorcycle"]}
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
            />
            <Field
              label="Make and model"
              placeholder="e.g. Toyota Vios"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
            <label className="upload-field">
              <Icon name="upload" />
              <strong>Upload OR/CR document</strong>
              <span>PDF, JPG, or PNG · Max 5 MB</span>
              <input type="file" />
            </label>
            <Button type="submit" icon="plus" className="full">
              Add vehicle
            </Button>
          </form>
        </section>

        <section className="panel vehicles-panel">
          <div className="section-head simple">
            <div>
              <h2>Registered vehicles</h2>
              <p>{rows.length} vehicles linked to your account</p>
            </div>
          </div>
          <div className="vehicle-list">
            {rows.map((vehicle) => (
              <article className="vehicle-card" key={vehicle.plate}>
                <div className="vehicle-icon">
                  <Icon name={vehicle.type === "Car" ? "car" : "parking"} />
                </div>
                <div className="vehicle-main">
                  <div>
                    <h3>{vehicle.plate}</h3>
                    <p>{vehicle.model} · {vehicle.type}</p>
                  </div>
                  <Badge status={vehicle.status} />
                </div>
                {vehicle.status === "pending" && (
                  <p className="vehicle-note">
                    You can reserve once your vehicle is verified.
                  </p>
                )}
                {vehicle.reason && (
                  <div className="reject-note">
                    <strong>Reason for rejection</strong>
                    <p>{vehicle.reason}</p>
                    <Button
                      variant="secondary"
                      onClick={() => openModal?.("review", vehicle.plate)}
                    >
                      Resubmit documents
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
