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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>
            Vehicle Verification Queue
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Review submitted LTO OR/CR documents and grant parking authorization
          </p>
        </div>
      </div>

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

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchVehicles();
          }}
          style={{ display: 'flex', gap: '8px', maxWidth: '440px' }}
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

      <Table
        isLoading={isLoading}
        columns={[
          {
            key: 'plateNumber',
            header: 'Plate & Model',
            render: (v) => (
              <div>
                <span style={{ fontWeight: 800, fontSize: '14px', color: 'var(--color-text)', display: 'block' }}>{v.plateNumber}</span>
                <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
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
                <span style={{ fontWeight: 700, fontSize: '12px', color: 'var(--color-text)', display: 'block' }}>{v.user?.fullName}</span>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', display: 'block' }}>
                  {v.user?.email} · <span style={{ textTransform: 'capitalize' }}>{v.user?.memberType}</span>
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
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>No document</span>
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
                  <p style={{ marginTop: '4px', fontSize: '11px', color: 'var(--color-primary-dark)', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={v.rejectionReason}>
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
          <div style={{ borderRadius: '12px', border: '1px solid var(--color-border)', background: '#FAFAFA', padding: '24px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}>
              <Icon name="file" size={48} />
            </div>
            <h4 style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-text)', margin: 0 }}>{viewDocVehicle.orCrDocument}</h4>
            <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', margin: 0 }}>
              Official Land Transportation Office (LTO) Certificate of Registration & Official Receipt on file.
            </p>
            <div style={{ paddingTop: '8px' }}>
              <a
                href={`http://localhost:5000/uploads/${viewDocVehicle.orCrDocument}`}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', textDecoration: 'none' }}
              >
                <span>Open Raw Document in New Tab</span>
                <Icon name="arrow" size={12} />
              </a>
            </div>
          </div>
        </Modal>
      )}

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
          <form onSubmit={handleRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <Input
              label="Rejection Reason *"
              placeholder="e.g. Expired OR/CR document, unreadable plate number"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              required
            />
            <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', margin: 0 }}>
              The user will see this explanation on their My Vehicles screen so they can re-upload valid documents.
            </p>
          </form>
        </Modal>
      )}

      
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
