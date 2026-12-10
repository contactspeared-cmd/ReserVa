import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';
import { DateFilter, DEFAULT_DATE_FILTER, matchesDateFilter } from '../../components/common/DateFilter';

export const MyVehiclesPage = () => {
  const [vehicles, setVehicles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState(DEFAULT_DATE_FILTER);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('success');

  const [plateNumber, setPlateNumber] = useState('');
  const [type, setType] = useState('car');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [orCrFile, setOrCrFile] = useState(null);
  const [formError, setFormError] = useState(null);

  const fetchVehicles = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await api.getMyVehicles();
      setVehicles(res.vehicles);
    } catch (err) {
      setLoadError(err.message || 'Failed to fetch vehicles. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!plateNumber.trim()) {
      setFormError('Plate number is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('plateNumber', plateNumber.toUpperCase().trim());
      formData.append('type', type);
      if (make) formData.append('make', make);
      if (model) formData.append('model', model);
      if (color) formData.append('color', color);
      if (orCrFile) formData.append('orCrDocument', orCrFile);

      const res = await api.addVehicle(formData);
      setToastType('success');
      setToastMessage(res.message);
      setIsAddModalOpen(false);

      setPlateNumber('');
      setMake('');
      setModel('');
      setColor('');
      setOrCrFile(null);
      await fetchVehicles();
    } catch (err) {
      setFormError(err.message || 'Failed to register vehicle.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteVehicle = async (id, plate) => {
    if (!window.confirm(`Are you sure you want to remove vehicle ${plate} from your account?`)) {
      return;
    }

    try {
      const res = await api.deleteVehicle(id);
      setToastType('success');
      setToastMessage(res.message);
      await fetchVehicles();
    } catch (err) {
      setToastType('error');
      setToastMessage(err.message || 'Could not delete vehicle.');
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters = normalizedQuery !== '' || statusFilter !== 'all' || typeFilter !== 'all' || dateFilter.preset !== 'all';
  const yearOptions = [
    ...new Set(
      vehicles
        .map((v) => new Date(v.createdAt).getFullYear())
        .filter((y) => !Number.isNaN(y))
    ),
  ].sort((a, b) => b - a);

  const filteredVehicles = vehicles.filter((v) => {
    if (statusFilter !== 'all' && v.verificationStatus !== statusFilter) return false;
    if (typeFilter !== 'all' && v.type !== typeFilter) return false;
    if (!matchesDateFilter(v.createdAt, dateFilter)) return false;
    if (!normalizedQuery) return true;
    const haystack = [v.plateNumber, v.make, v.model, v.color, v.type]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setTypeFilter('all');
    setDateFilter(DEFAULT_DATE_FILTER);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>My Vehicles</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Registered vehicles for WMSU campus parking access (Max 3 vehicles)
          </p>
        </div>
        <Button
          variant="primary"
          icon="plus"
          disabled={vehicles.length >= 3}
          onClick={() => {
            setFormError(null);
            setIsAddModalOpen(true);
          }}
        >
          Register Vehicle ({vehicles.length}/3)
        </Button>
      </div>

      <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', fontSize: '12px', color: '#52525B', display: 'flex', alignItems: 'flex-start', gap: '12px', boxShadow: 'var(--shadow-card)' }}>
        <div style={{ color: 'var(--color-primary)', marginTop: '2px', flexShrink: 0 }}>
          <Icon name="shield" size={20} />
        </div>
        <div>
          <span style={{ fontWeight: 700, color: 'var(--color-text)', display: 'block' }}>Vehicle Verification Policy:</span>
          <p style={{ marginTop: '2px', lineHeight: 1.5, margin: 0 }}>
            Per campus security policy, only <span style={{ fontWeight: 600, color: '#15803D' }}>Verified</span> vehicles with an approved LTO OR/CR document are permitted to reserve and enter campus parking slots. Unverified or rejected vehicles cannot make reservations.
          </p>
        </div>
      </div>

      {vehicles.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 240px', minWidth: '200px' }}>
            <div style={{ position: 'absolute', left: '12px', color: 'var(--color-text-muted)', display: 'flex', pointerEvents: 'none' }}>
              <Icon name="search" size={16} />
            </div>
            <input
              type="search"
              className="res-input-field"
              placeholder="Search by plate number, make, model, or color..."
              aria-label="Search my vehicles"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '0 1 190px', minWidth: '160px' }}>
            <select
              className="res-select-field"
              aria-label="Filter vehicles by verification status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '0 1 180px', minWidth: '150px' }}>
            <select
              className="res-select-field"
              aria-label="Filter vehicles by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="car">Car</option>
              <option value="motorcycle">Motorcycle</option>
            </select>
            <div style={{ position: 'absolute', right: '12px', pointerEvents: 'none', color: 'var(--color-text-muted)', display: 'flex' }}>
              <Icon name="chevronDown" size={16} />
            </div>
          </div>

          <DateFilter
            value={dateFilter}
            onChange={setDateFilter}
            yearOptions={yearOptions}
            ariaLabel="Filter vehicles by date added"
            monthAriaLabel="Select vehicle month"
            yearAriaLabel="Select vehicle year"
          />

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" icon="close" onClick={clearFilters}>
              Clear Filters
            </Button>
          )}

          <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
            Showing {filteredVehicles.length} of {vehicles.length} vehicles
          </span>
        </div>
      )}

      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          {[1, 2].map((n) => (
            <div key={n} style={{ height: '176px', borderRadius: '12px', border: '1px solid var(--color-border)', background: '#fff', padding: '20px', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px dashed var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px', color: 'var(--color-border)' }}>
            <Icon name="car" size={40} />
          </div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#27272A', margin: 0 }}>No vehicles registered yet</h3>
          <p style={{ marginTop: '4px', fontSize: '12px', color: 'var(--color-text-muted)', maxWidth: '380px', marginInline: 'auto' }}>
            You must register your car or motorcycle and upload its OR/CR document before you can reserve a parking slot.
          </p>
          <Button
            variant="primary"
            icon="plus"
            style={{ marginTop: '20px' }}
            onClick={() => setIsAddModalOpen(true)}
          >
            Register Your Vehicle Now
          </Button>
        </div>
      ) : filteredVehicles.length === 0 ? (
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px dashed var(--color-border)', background: '#fff', padding: '48px', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px', color: 'var(--color-border)' }}>
            <Icon name="search" size={40} />
          </div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#27272A', margin: 0 }}>No vehicles match your filters</h3>
          <p style={{ marginTop: '4px', fontSize: '12px', color: 'var(--color-text-muted)', maxWidth: '380px', marginInline: 'auto' }}>
            Try a different search term, verification status, or vehicle type.
          </p>
          <Button variant="secondary" size="sm" style={{ marginTop: '20px' }} onClick={clearFilters}>
            Clear Filters
          </Button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          {filteredVehicles.map((v) => (
            <Card
              key={v.id}
              headerAction={
                <Badge
                  status={
                    v.verificationStatus === 'verified'
                      ? 'Verified'
                      : v.verificationStatus === 'rejected'
                      ? 'Rejected'
                      : 'Pending'
                  }
                />
              }
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', height: '36px', width: '36px', alignItems: 'center', justifyContent: 'center', borderRadius: '8px', background: '#F4F4F5', color: '#3F3F46' }}>
                    <Icon name={v.type === 'motorcycle' ? 'motorcycle' : 'car'} size={20} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 900, color: 'var(--color-text)', margin: 0 }}>
                      {v.plateNumber}
                    </h3>
                    <p style={{ fontSize: '11px', fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'capitalize', margin: 0 }}>
                      {v.type} {v.make ? `· ${v.make}` : ''} {v.model ? v.model : ''}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '8px', fontSize: '12px', color: '#52525B', borderTop: '1px solid #F4F4F5' }}>
                  {v.color && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>Color:</span>
                      <span style={{ fontWeight: 500, color: 'var(--color-text)' }}>{v.color}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--color-text-muted)' }}>OR/CR Document:</span>
                    <span style={{ fontWeight: 500, color: 'var(--color-text)' }}>
                      {v.orCrDocument ? 'Uploaded (PDF/Image)' : 'None'}
                    </span>
                  </div>
                </div>

                {v.verificationStatus === 'rejected' && v.rejectionReason && (
                  <div style={{ marginTop: '12px', borderRadius: '8px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '10px', fontSize: '12px', color: 'var(--color-primary-dark)' }}>
                    <span style={{ fontWeight: 700 }}>Rejection Reason:</span>
                    <p style={{ margin: '2px 0 0 0' }}>{v.rejectionReason}</p>
                  </div>
                )}
              </div>

              <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #F4F4F5', paddingTop: '12px' }}>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  Added on {new Date(v.createdAt).toLocaleDateString()}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="trash"
                  style={{ color: 'var(--color-primary)' }}
                  onClick={() => handleDeleteVehicle(v.id, v.plateNumber)}
                >
                  Remove
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Register Vehicle"
        subtitle="Submit vehicle details and OR/CR for campus security verification"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleAddVehicle} isLoading={isSubmitting}>
              Submit for Verification
            </Button>
          </>
        }
      >
        <form onSubmit={handleAddVehicle} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {formError && (
            <div style={{ borderRadius: '8px', border: '1px solid #FECDD3', background: 'var(--color-primary-tint)', padding: '12px', fontSize: '12px', color: 'var(--color-primary-dark)' }}>
              {formError}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <Input
              label="Plate Number *"
              placeholder="e.g. ABC 1234"
              required
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
            />

            <Select
              label="Vehicle Type *"
              value={type}
              onChange={(e) => setType(e.target.value)}
              options={[
                { value: 'car', label: 'Car (4-Wheel)' },
                { value: 'motorcycle', label: 'Motorcycle / Scooter' },
              ]}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
            <Input
              label="Make"
              placeholder="e.g. Toyota"
              value={make}
              onChange={(e) => setMake(e.target.value)}
            />
            <Input
              label="Model"
              placeholder="e.g. Vios"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
            <Input
              label="Color"
              placeholder="e.g. Red"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>

          <div>
            <label style={{ marginBottom: '6px', display: 'block', fontSize: '12px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#3F3F46' }}>
              Upload LTO OR/CR Document *
            </label>
            <div style={{ borderRadius: '12px', border: '1px dashed var(--color-border)', padding: '16px', textAlign: 'center' }}>
              <input
                type="file"
                id="orCrFile"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setOrCrFile(e.target.files?.[0] || null)}
                style={{ display: 'none' }}
              />
              <label htmlFor="orCrFile" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <Icon name="file" size={32} />
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-primary)' }}>
                  {orCrFile ? orCrFile.name : 'Click to select OR/CR file (PDF or Image)'}
                </span>
                <p style={{ fontSize: '10px', color: 'var(--color-text-muted)', margin: 0 }}>Maximum file size: 10MB</p>
              </label>
            </div>
          </div>
        </form>
      </Modal>

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
