import React, { useState, useEffect } from 'react';
import { api, Vehicle } from '../../services/api';
import { Button } from '../../components/common/Button';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Tabs } from '../../components/common/Tabs';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Toast } from '../../components/common/Toast';
import { Icon } from '../../components/common/Icon';

export const AdminVehiclesPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending');
  const [search, setSearch] = useState('');

  // Modals
  const [viewDocVehicle, setViewDocVehicle] = useState<Vehicle | null>(null);
  const [rejectVehicle, setRejectVehicle] = useState<Vehicle | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const fetchVehicles = async () => {
    try {
      setIsLoading(true);
      const params: any = {};
      if (activeTab !== 'all') params.status = activeTab;
      if (search.trim()) params.search = search.trim();

      const res = await api.getAdminVehicles(params);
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
  }, [activeTab]);

  const handleApprove = async (v: Vehicle) => {
    setIsSubmitting(true);
    try {
      await api.verifyVehicle(v.id, 'approve');
      setToastType('success');
      setToastMessage(`Vehicle ${v.plateNumber} verified and approved.`);
      await fetchVehicles();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to approve vehicle.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectVehicle) return;
    setIsSubmitting(true);
    try {
      await api.verifyVehicle(rejectVehicle.id, 'reject', rejectionReason);
      setToastType('success');
      setToastMessage(`Vehicle ${rejectVehicle.plateNumber} rejected with reason.`);
      setRejectVehicle(null);
      setRejectionReason('');
      await fetchVehicles();
    } catch (err: any) {
      setToastType('error');
      setToastMessage(err.message || 'Failed to reject vehicle.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Vehicle Verification Queue
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Review submitted LTO OR/CR documents and grant parking authorization
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[
          { id: 'pending', label: 'Pending Review' },
          { id: 'verified', label: 'Approved Vehicles' },
          { id: 'rejected', label: 'Rejected Vehicles' },
          { id: 'all', label: 'All Registered' },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {/* Search Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchVehicles();
          }}
          className="flex gap-2 max-w-md"
        >
          <Input
            placeholder="Search plate, owner, or email..."
            leftIcon="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>

      {/* Table */}
      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'plateNumber',
            header: 'Plate & Model',
            render: (v) => (
              <div>
                <span className="font-extrabold text-sm text-zinc-900 block">{v.plateNumber}</span>
                <span className="text-xs text-zinc-500 capitalize">
                  {v.type} {v.make ? `· ${v.make}` : ''} {v.model ? v.model : ''}
                </span>
              </div>
            ),
          },
          {
            key: 'owner',
            header: 'Registered Owner',
            render: (v) => (
              <div>
                <span className="font-bold text-xs text-zinc-900 block">{v.user?.fullName}</span>
                <span className="text-[11px] text-zinc-500 block">
                  {v.user?.email} · <span className="capitalize">{v.user?.memberType}</span>
                </span>
              </div>
            ),
          },
          {
            key: 'document',
            header: 'OR/CR Document',
            render: (v) => (
              <div>
                {v.orCrDocument ? (
                  <Button
                    variant="outline"
                    size="sm"
                    icon="file"
                    onClick={() => setViewDocVehicle(v)}
                  >
                    View Document
                  </Button>
                ) : (
                  <span className="text-xs text-zinc-400 italic">No document</span>
                )}
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Verification Status',
            render: (v) => (
              <div>
                <Badge
                  status={
                    v.verificationStatus === 'verified'
                      ? 'Verified'
                      : v.verificationStatus === 'rejected'
                      ? 'Rejected'
                      : 'Pending'
                  }
                />
                {v.rejectionReason && (
                  <p className="mt-1 text-[11px] text-[#7A1020] max-w-xs truncate" title={v.rejectionReason}>
                    Reason: {v.rejectionReason}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (v) => (
              <div className="flex items-center gap-2">
                {v.verificationStatus !== 'verified' && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon="check"
                    onClick={() => handleApprove(v)}
                    disabled={isSubmitting}
                  >
                    Approve
                  </Button>
                )}
                {v.verificationStatus !== 'rejected' && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon="close"
                    onClick={() => {
                      setRejectVehicle(v);
                      setRejectionReason('');
                    }}
                    disabled={isSubmitting}
                  >
                    Reject
                  </Button>
                )}
              </div>
            ),
          },
        ]}
        data={vehicles}
        keyExtractor={(v) => String(v.id)}
      />

      {/* Document Viewer Modal */}
      {viewDocVehicle && (
        <Modal
          isOpen={!!viewDocVehicle}
          onClose={() => setViewDocVehicle(null)}
          title="LTO OR/CR Document Viewer"
          subtitle={`Plate: ${viewDocVehicle.plateNumber} · Owner: ${viewDocVehicle.user?.fullName}`}
          footer={
            <Button variant="secondary" onClick={() => setViewDocVehicle(null)}>
              Close Document
            </Button>
          }
        >
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center space-y-3">
            <Icon name="file" className="mx-auto h-12 w-12 text-[#A6192E]" />
            <h4 className="font-bold text-sm text-zinc-900">{viewDocVehicle.orCrDocument}</h4>
            <p className="text-xs text-zinc-500">
              Official Land Transportation Office (LTO) Certificate of Registration & Official Receipt on file.
            </p>
            <div className="pt-2">
              <a
                href={`http://localhost:5000/uploads/${viewDocVehicle.orCrDocument}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A6192E] hover:underline"
              >
                <span>Open Raw Document in New Tab</span>
                <Icon name="arrow" className="h-3 w-3" />
              </a>
            </div>
          </div>
        </Modal>
      )}

      {/* Rejection Modal */}
      {rejectVehicle && (
        <Modal
          isOpen={!!rejectVehicle}
          onClose={() => setRejectVehicle(null)}
          title={`Reject Vehicle ${rejectVehicle.plateNumber}`}
          subtitle="Provide a reason explaining why the document or vehicle is rejected"
          footer={
            <>
              <Button variant="secondary" onClick={() => setRejectVehicle(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleRejectSubmit} isLoading={isSubmitting}>
                Confirm Rejection
              </Button>
            </>
          }
        >
          <form onSubmit={handleRejectSubmit} className="space-y-3">
            <Input
              label="Rejection Reason *"
              placeholder="e.g. Expired OR/CR document, unreadable plate number"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              required
            />
            <p className="text-[11px] text-zinc-500">
              The user will see this explanation on their My Vehicles screen so they can re-upload valid documents.
            </p>
          </form>
        </Modal>
      )}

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
