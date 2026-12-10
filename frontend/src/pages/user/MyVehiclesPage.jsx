import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Callout } from '../../components/common/Callout';
import { Icon } from '../../components/common/Icon';
import { EmptyState, ErrorState } from '../../components/common/EmptyState';
import { SkeletonRows } from '../../components/common/Skeleton';
import { DocumentPreview } from '../../components/console/DocumentPreview';
import { formatDate, VEHICLE_TYPE_LABEL } from '../../utils/format';

const MAX_VEHICLES = 3;
const MAX_FILE_MB = 10;
const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png'];

const blank = { plateNumber: '', type: 'car', make: '', model: '', color: '' };

function FileField({ file, onChange, error, required }) {
  const inputRef = useRef(null);
  return (
    <div className="res-form-group">
      <span className="res-label" id="orcr-label">
        OR/CR document{!required && <span className="res-label__optional"> (optional)</span>}
      </span>
      <div className="res-cluster">
        <Button type="button" variant="outline" icon="file" onClick={() => inputRef.current?.click()} aria-describedby="orcr-help">
          {file ? 'Choose a different file' : 'Choose file'}
        </Button>
        <span className="res-text-sm res-truncate" style={{ maxWidth: 240 }}>{file ? file.name : 'No file chosen'}</span>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="sr-only"
        aria-labelledby="orcr-label"
        onChange={(e) => onChange(e.target.files?.[0] || null)}
      />
      {error ? (
        <p className="res-error-text" role="alert"><Icon name="warning" size={13} />{error}</p>
      ) : (
        <p id="orcr-help" className="res-helper-text">A clear photo or PDF of the official receipt and certificate of registration. JPG, PNG or PDF, up to {MAX_FILE_MB} MB.</p>
      )}
    </div>
  );
}

function checkFile(file, required) {
  if (!file) return required ? 'Attach the OR/CR so campus security can verify the vehicle.' : null;
  if (!ACCEPTED.includes(file.type)) return 'Use a JPG, PNG or PDF file.';
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `The file is larger than ${MAX_FILE_MB} MB.`;
  return null;
}

export const MyVehiclesPage = () => {
  const toast = useToast();
  const [vehicles, setVehicles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');

  const [editing, setEditing] = useState(null); // 'new' | vehicle
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await api.getMyVehicles();
      setVehicles(res.vehicles || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = (vehicle) => {
    setErrors({});
    setFile(null);
    setEditing(vehicle);
    setForm(vehicle === 'new' ? blank : { plateNumber: vehicle.plateNumber, type: vehicle.type, make: vehicle.make || '', model: vehicle.model || '', color: vehicle.color || '' });
  };

  const isNew = editing === 'new';
  const needsDoc = isNew || editing?.verificationStatus === 'rejected';

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (isNew && form.plateNumber.trim().length < 3) errs.plateNumber = 'Enter the plate number as it appears on the vehicle.';
    const fileErr = checkFile(file, needsDoc);
    if (fileErr) errs.file = fileErr;
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      let res;
      if (isNew) {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => v && fd.append(k, k === 'plateNumber' ? v.toUpperCase().trim() : v.trim()));
        fd.append('orCrDocument', file);
        res = await api.addVehicle(fd);
      } else if (file) {
        const fd = new FormData();
        ['make', 'model', 'color'].forEach((k) => fd.append(k, form[k].trim()));
        fd.append('orCrDocument', file);
        res = await api.updateVehicle(editing.id, fd);
      } else {
        res = await api.updateVehicle(editing.id, { make: form.make.trim(), model: form.model.trim(), color: form.color.trim() });
      }
      toast.success(res.message);
      setEditing(null);
      await load();
    } catch (err) {
      if (err.status === 409) setErrors({ plateNumber: err.message });
      else toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const res = await api.deleteVehicle(deleting.id);
      toast.success(res.message);
      setDeleting(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = vehicles.filter((v) => {
    if (status !== 'all' && v.verificationStatus !== status) return false;
    if (type !== 'all' && v.type !== type) return false;
    if (!q) return true;
    return [v.plateNumber, v.make, v.model, v.color].filter(Boolean).join(' ').toLowerCase().includes(q);
  });
  const clear = () => {
    setSearch('');
    setStatus('all');
    setType('all');
  };
  const atLimit = vehicles.length >= MAX_VEHICLES;
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="res-page">
      <PageHeader
        title="My vehicles"
        description={`Campus security verifies each vehicle from its OR/CR before it can book. You can register up to ${MAX_VEHICLES}.`}
        actions={
          <Button icon="plus" onClick={() => open('new')} disabled={atLimit} title={atLimit ? `You already have ${MAX_VEHICLES} vehicles` : undefined}>
            Add vehicle
          </Button>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : isLoading ? (
        <SkeletonRows rows={3} height={110} />
      ) : vehicles.length === 0 ? (
        <EmptyState bordered icon="car" title="No vehicles yet" description="Add your car or motorcycle with its OR/CR. Verification usually takes one working day." actionLabel="Add vehicle" onAction={() => open('new')} />
      ) : (
        <div className="res-stack">
          <div className="res-filter-bar">
            <Input groupClassName="res-filter-bar__search res-form-group--flush" aria-label="Search my vehicles" type="search" leftIcon="search" placeholder="Plate, make, model or colour" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select
              groupClassName="res-form-group--flush"
              aria-label="Filter vehicles by verification status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: 'all', label: 'Any status' },
                { value: 'verified', label: 'Verified' },
                { value: 'pending', label: 'Pending review' },
                { value: 'rejected', label: 'Rejected' },
              ]}
            />
            <Select
              groupClassName="res-form-group--flush"
              aria-label="Filter vehicles by type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              options={[
                { value: 'all', label: 'Any type' },
                { value: 'car', label: 'Car' },
                { value: 'motorcycle', label: 'Motorcycle' },
              ]}
            />
          </div>
          <p className="res-text-xs res-text-muted" aria-live="polite">
            Showing {filtered.length} of {vehicles.length} vehicles
          </p>

          {filtered.length === 0 ? (
            <EmptyState icon="search" title="No vehicles match your filters" actionLabel="Clear filters" onAction={clear} />
          ) : (
            <div className="res-grid-3">
              {filtered.map((v) => (
                <Card key={v.id} headerAction={<Badge status={v.verificationStatus} size="sm" />} title={<span className="res-code" style={{ fontSize: 'var(--font-size-md)' }}>{v.plateNumber}</span>}>
                  <div className="res-stack res-stack--sm">
                    <p className="res-text-sm res-text-muted">
                      {[VEHICLE_TYPE_LABEL[v.type], v.make, v.model, v.color].filter(Boolean).join(' · ')}
                    </p>
                    {v.verificationStatus === 'rejected' && (
                      <Callout tone="danger" title="Not approved">
                        {v.rejectionReason || 'The document could not be verified.'} Upload a new OR/CR to try again.
                      </Callout>
                    )}
                    {v.verificationStatus === 'pending' && <p className="res-helper-text">Waiting for campus security. We’ll notify you when it’s checked.</p>}
                    <p className="res-helper-text">Added {formatDate(v.createdAt, { withYear: true })}</p>
                    <div className="res-cluster">
                      <Button size="sm" variant={v.verificationStatus === 'rejected' ? 'primary' : 'outline'} icon={v.verificationStatus === 'rejected' ? 'refresh' : 'edit'} onClick={() => open(v)}>
                        {v.verificationStatus === 'rejected' ? 'Resubmit' : 'Edit'}
                      </Button>
                      {v.orCrDocument && (
                        <Button size="sm" variant="ghost" icon="eye" onClick={() => setViewing(v)}>
                          Document
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" icon="trash" aria-label={`Remove ${v.plateNumber}`} onClick={() => setDeleting(v)} style={{ marginLeft: 'auto' }} />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={isNew ? 'Add a vehicle' : editing?.verificationStatus === 'rejected' ? `Resubmit ${editing?.plateNumber}` : `Edit ${editing?.plateNumber}`}
        subtitle={!isNew && editing?.verificationStatus !== 'rejected' ? 'Uploading a new document sends the vehicle back for verification.' : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
            <Button type="submit" form="vehicle-form" isLoading={busy}>
              {isNew ? 'Submit for verification' : file ? 'Upload and resubmit' : 'Save changes'}
            </Button>
          </>
        }
      >
        <form id="vehicle-form" onSubmit={submit} noValidate className="res-stack res-stack--sm">
          {isNew ? (
            <div className="res-grid-2" style={{ gap: 'var(--space-3)' }}>
              <Input label="Plate number" value={form.plateNumber} onChange={(e) => setForm({ ...form, plateNumber: e.target.value.toUpperCase() })} error={errors.plateNumber} placeholder="ABC 1234" required autoComplete="off" />
              <Select label="Type" value={form.type} onChange={set('type')} options={[{ value: 'car', label: 'Car' }, { value: 'motorcycle', label: 'Motorcycle' }]} />
            </div>
          ) : (
            <p className="res-text-sm res-text-muted">Plate number and type can’t be changed. Remove the vehicle and add it again if they’re wrong.</p>
          )}
          <div className="res-grid-3" style={{ gap: 'var(--space-3)' }}>
            <Input label="Make" optional value={form.make} onChange={set('make')} placeholder="Toyota" />
            <Input label="Model" optional value={form.model} onChange={set('model')} placeholder="Vios" />
            <Input label="Colour" optional value={form.color} onChange={set('color')} placeholder="Silver" />
          </div>
          <FileField file={file} onChange={setFile} error={errors.file} required={needsDoc} />
        </form>
      </Modal>

      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} maxWidth="lg" title={`OR/CR for ${viewing?.plateNumber}`}>
        {viewing && <DocumentPreview vehicleId={viewing.id} />}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        isLoading={busy}
        variant="danger"
        title={`Remove ${deleting?.plateNumber}?`}
        message="Its document is deleted too. Vehicles with an active booking can’t be removed."
        confirmLabel="Remove vehicle"
      />
    </div>
  );
};
