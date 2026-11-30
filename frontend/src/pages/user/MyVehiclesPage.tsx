import React, { useState, useEffect } from 'react';
import { api, Vehicle } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';

export const MyVehiclesPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  // Add vehicle form state
  const [plateNumber, setPlateNumber] = useState('');
  const [type, setType] = useState<'car' | 'motorcycle'>('car');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [orCrFile, setOrCrFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchVehicles = async () => {
    try {
      setIsLoading(true);
      const res = await api.getMyVehicles();
      setVehicles(res.vehicles);
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to fetch vehicles.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  const handleAddVehicle = async (e: React.FormEvent) => {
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
      // Reset form
      setPlateNumber('');
      setMake('');
      setModel('');
      setColor('');
      setOrCrFile(null);
      await fetchVehicles();
    } catch (err: any) {
      setFormError(err.message || 'Failed to register vehicle.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteVehicle = async (id: number, plate: string) => {
    if (!window.confirm(`Are you sure you want to remove vehicle ${plate} from your account?`)) {
      return;
    }

    try {
      const res = await api.deleteVehicle(id);
      setToastType('success');
      setToastMessage(res.message);
      await fetchVehicles();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Could not delete vehicle.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">My Vehicles</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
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

      {/* Info notice about verification */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs text-zinc-600 flex items-start gap-3 shadow-xs">
        <Icon name="shield" className="h-5 w-5 text-[#A6192E] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-zinc-900">Vehicle Verification Policy:</span>
          <p className="mt-0.5 leading-relaxed">
            Per campus security policy, only <span className="font-semibold text-emerald-700">Verified</span> vehicles with an approved LTO OR/CR document are permitted to reserve and enter campus parking slots. Unverified or rejected vehicles cannot make reservations.
          </p>
        </div>
      </div>

      {/* Vehicles List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 rounded-xl border border-zinc-200 bg-white p-5 animate-pulse" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Icon name="car" className="mx-auto h-10 w-10 text-zinc-300 mb-3" />
          <h3 className="text-base font-bold text-zinc-800">No vehicles registered yet</h3>
          <p className="mt-1 text-xs text-zinc-500 max-w-sm mx-auto">
            You must register your car or motorcycle and upload its OR/CR document before you can reserve a parking slot.
          </p>
          <Button
            variant="primary"
            icon="plus"
            className="mt-5"
            onClick={() => setIsAddModalOpen(true)}
          >
            Register Your Vehicle Now
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <Card
              key={v.id}
              className="relative flex flex-col justify-between"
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
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <Icon name={v.type === 'motorcycle' ? 'motorcycle' : 'car'} className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold tracking-tight text-zinc-900">
                      {v.plateNumber}
                    </h3>
                    <p className="text-[11px] font-medium text-zinc-500 capitalize">
                      {v.type} {v.make ? `· ${v.make}` : ''} {v.model ? v.model : ''}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 text-xs text-zinc-600 border-t border-zinc-100">
                  {v.color && (
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Color:</span>
                      <span className="font-medium text-zinc-800">{v.color}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-zinc-400">OR/CR Document:</span>
                    <span className="font-medium text-zinc-800">
                      {v.orCrDocument ? 'Uploaded (PDF/Image)' : 'None'}
                    </span>
                  </div>
                </div>

                {/* Display Rejection Reason if rejected */}
                {v.verificationStatus === 'rejected' && v.rejectionReason && (
                  <div className="mt-3 rounded-lg border border-[#EBC5CB] bg-[#FDECEE] p-2.5 text-xs text-[#7A1020]">
                    <span className="font-bold">Rejection Reason:</span>
                    <p className="mt-0.5">{v.rejectionReason}</p>
                  </div>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-3">
                <span className="text-[11px] text-zinc-400">
                  Added on {new Date(v.createdAt).toLocaleDateString()}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="trash"
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => handleDeleteVehicle(v.id, v.plateNumber)}
                >
                  Remove
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Vehicle Modal */}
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
        <form onSubmit={handleAddVehicle} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-[#EBC5CB] bg-[#FDECEE] p-3 text-xs text-[#7A1020]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              onChange={(e) => setType(e.target.value as any)}
              options={[
                { value: 'car', label: 'Car (4-Wheel)' },
                { value: 'motorcycle', label: 'Motorcycle / Scooter' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-700">
              Upload LTO OR/CR Document *
            </label>
            <div className="rounded-xl border border-dashed border-zinc-300 p-4 text-center hover:border-[#A6192E] transition">
              <input
                type="file"
                id="orCrFile"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setOrCrFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <label htmlFor="orCrFile" className="cursor-pointer">
                <Icon name="file" className="mx-auto h-8 w-8 text-zinc-400 mb-1.5" />
                <span className="text-xs font-semibold text-[#A6192E]">
                  {orCrFile ? orCrFile.name : 'Click to select OR/CR file (PDF or Image)'}
                </span>
                <p className="text-[10px] text-zinc-400 mt-1">Maximum file size: 10MB</p>
              </label>
            </div>
          </div>
        </form>
      </Modal>

      {/* Toast */}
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
