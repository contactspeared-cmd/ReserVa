import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Tabs } from '../../components/common/Tabs';
import { Table } from '../../components/common/Table';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { Pagination } from '../../components/common/Pagination';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { DocumentPreview } from '../../components/console/DocumentPreview';
import { useToast } from '../../context/ToastContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { formatRelative, VEHICLE_TYPE_LABEL } from '../../utils/format';

const PAGE_SIZE = 25;
const REJECT_PRESETS = [
  'The document is blurry or cut off',
  'The plate number does not match the document',
  'The registration has expired',
  'The document belongs to a different vehicle',
];

export const AdminVehiclesPage = () => {
  const toast = useToast();
  const { refreshCounts } = useOutletContext() || {};
  const [status, setStatus] = useState('pending');
  const [type, setType] = useState('all');
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 350);
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState([]);

  const [reviewing, setReviewing] = useState(null);
  const [rejecting, setRejecting] = useState(null); // vehicle | 'bulk'
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async ({ quiet } = {}) => {
      if (!quiet) setIsLoading(true);
      try {
        setError(null);
        const res = await api.getAdminVehicles({ status, type, search: debounced, page, pageSize: PAGE_SIZE });
        setRows(res.vehicles);
        setCounts(res.counts || {});
        setPagination(res.pagination);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [status, type, debounced, page]
  );

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    setPage(1);
    setSelected([]);
  }, [status, type, debounced]);
  useLiveRefresh(['vehicle:submitted'], () => load({ quiet: true }));

  const afterChange = async () => {
    setSelected([]);
    await load({ quiet: true });
    refreshCounts?.();
  };

  const approve = async (vehicle) => {
    setBusy(true);
    try {
      await api.verifyVehicle(vehicle.id, 'approve');
      toast.success(`${vehicle.plateNumber} approved. The owner can book now.`);
      setReviewing(null);
      await afterChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const reject = async (reason) => {
    setBusy(true);
    try {
      if (rejecting === 'bulk') {
        const res = await api.bulkVerifyVehicles(selected, 'reject', reason);
        toast.success(res.message);
      } else {
        await api.verifyVehicle(rejecting.id, 'reject', reason);
        toast.success(`${rejecting.plateNumber} rejected. The owner was told why.`);
      }
      setRejecting(null);
      setReviewing(null);
      await afterChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const bulkApprove = async () => {
    setBusy(true);
    try {
      const res = await api.bulkVerifyVehicles(selected, 'approve');
      toast.success(res.message);
      await afterChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'plateNumber',
      header: 'Vehicle',
      sortable: true,
      render: (v) => (
        <div>
          <span className="res-cell-primary res-code" style={{ fontSize: 'var(--font-size-base)' }}>{v.plateNumber}</span>
          <span className="res-cell-secondary">
            {[VEHICLE_TYPE_LABEL[v.type], v.make, v.model, v.color].filter(Boolean).join(' · ')}
          </span>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      sortable: true,
      sortValue: (v) => v.user?.fullName,
      render: (v) => (
        <div>
          <span className="res-cell-primary">{v.user?.fullName}</span>
          <span className="res-cell-secondary">{v.user?.email}</span>
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Submitted',
      sortable: true,
      sortValue: (v) => new Date(v.updatedAt || v.createdAt).getTime(),
      render: (v) => <span className="res-text-muted">{formatRelative(v.updatedAt || v.createdAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (v) => (
        <div>
          <Badge status={v.verificationStatus} size="sm" />
          {v.rejectionReason && <span className="res-cell-secondary">{v.rejectionReason}</span>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      label: 'Actions',
      align: 'right',
      render: (v) => (
        <div className="res-table__actions">
          <Button size="sm" variant={v.verificationStatus === 'pending' ? 'primary' : 'outline'} icon="eye" onClick={() => setReviewing(v)}>
            {v.verificationStatus === 'pending' ? 'Review' : 'View'}
          </Button>
        </div>
      ),
    },
  ];

  const tabs = [
    { id: 'pending', label: 'Waiting', count: counts.pending },
    { id: 'rejected', label: 'Rejected', count: counts.rejected },
    { id: 'verified', label: 'Verified', count: counts.verified },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className="res-page">
      <PageHeader
        title="Vehicle checks"
        description="Compare each uploaded OR/CR with the plate and type. Only verified vehicles can be used to book."
      />

      <Tabs tabs={tabs} activeTab={status} onChange={setStatus} label="Verification status" />

      <div className="res-filter-bar">
        <Input
          groupClassName="res-filter-bar__search res-form-group--flush"
          label="Search"
          type="search"
          leftIcon="search"
          placeholder="Plate, make, model, owner or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Vehicle type"
          groupClassName="res-form-group--flush"
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={[
            { value: 'all', label: 'Any type' },
            { value: 'car', label: 'Car' },
            { value: 'motorcycle', label: 'Motorcycle' },
          ]}
        />
      </div>

      {selected.length > 0 && (
        <div className="res-bulk-bar" role="region" aria-label="Bulk actions">
          <span>{selected.length} selected</span>
          <Button size="sm" variant="outline" onClick={bulkApprove} disabled={busy}>
            Approve all
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRejecting('bulk')} disabled={busy}>
            Reject all
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])} style={{ color: 'inherit', marginLeft: 'auto' }}>
            Clear selection
          </Button>
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <Table
            columns={columns}
            data={rows}
            isLoading={isLoading}
            keyExtractor={(v) => v.id}
            selectable={status === 'pending'}
            selectedKeys={selected}
            onSelectionChange={setSelected}
            caption="Vehicles"
            empty={
              <EmptyState
                icon="shield"
                title={status === 'pending' && !debounced ? 'The queue is clear' : 'No vehicles match'}
                description={status === 'pending' && !debounced ? 'New registrations show up here as soon as drivers submit them.' : 'Try another tab or search term.'}
              />
            }
          />
          <Pagination currentPage={page} totalPages={pagination.totalPages} total={pagination.total} pageSize={PAGE_SIZE} noun="vehicle" onPageChange={setPage} />
        </>
      )}

      <Modal
        isOpen={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        maxWidth="lg"
        title={reviewing ? `Review ${reviewing.plateNumber}` : ''}
        subtitle={reviewing ? `${reviewing.user?.fullName} · ${reviewing.user?.email}` : ''}
        footer={
          reviewing && (
            <>
              <Button variant="outline" onClick={() => setReviewing(null)}>
                Close
              </Button>
              {reviewing.verificationStatus !== 'rejected' && (
                <Button variant="danger" onClick={() => setRejecting(reviewing)} disabled={busy}>
                  Reject
                </Button>
              )}
              {reviewing.verificationStatus !== 'verified' && (
                <Button icon="check" onClick={() => approve(reviewing)} isLoading={busy}>
                  Approve
                </Button>
              )}
            </>
          )
        }
      >
        {reviewing && (
          <div className="res-stack">
            <dl className="res-dl">
              <div className="res-dl__row"><dt>Plate</dt><dd className="res-code">{reviewing.plateNumber}</dd></div>
              <div className="res-dl__row"><dt>Type</dt><dd>{VEHICLE_TYPE_LABEL[reviewing.type]}</dd></div>
              <div className="res-dl__row"><dt>Make and model</dt><dd>{[reviewing.make, reviewing.model].filter(Boolean).join(' ') || '—'}</dd></div>
              <div className="res-dl__row"><dt>Colour</dt><dd>{reviewing.color || '—'}</dd></div>
              <div className="res-dl__row"><dt>Status</dt><dd><Badge status={reviewing.verificationStatus} size="sm" /></dd></div>
            </dl>
            {reviewing.orCrDocument ? <DocumentPreview vehicleId={reviewing.id} /> : <p className="res-text-muted">No document was uploaded.</p>}
          </div>
        )}
      </Modal>

      <RejectDialog
        isOpen={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        onConfirm={reject}
        busy={busy}
        title={rejecting === 'bulk' ? `Reject ${selected.length} vehicles?` : `Reject ${rejecting?.plateNumber}?`}
      />
    </div>
  );
};

function RejectDialog({ isOpen, onClose, onConfirm, busy, title }) {
  const [preset, setPreset] = useState(REJECT_PRESETS[0]);
  useEffect(() => {
    if (isOpen) setPreset(REJECT_PRESETS[0]);
  }, [isOpen]);
  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={(note) => onConfirm(note ? `${preset}. ${note}` : preset)}
      isLoading={busy}
      variant="danger"
      title={title}
      confirmLabel="Reject"
      reasonLabel="Extra detail for the driver"
      message={
        <div className="res-stack res-stack--sm">
          <p>The driver sees this reason and can upload a new document.</p>
          <Select
            label="Reason"
            groupClassName="res-form-group--flush"
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            options={REJECT_PRESETS.map((r) => ({ value: r, label: r }))}
          />
        </div>
      }
    />
  );
}
