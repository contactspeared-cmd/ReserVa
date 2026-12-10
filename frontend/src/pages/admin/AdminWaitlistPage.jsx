import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { Table } from '../../components/common/Table';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Pagination } from '../../components/common/Pagination';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { formatDate, formatTimeRange, formatDateTime } from '../../utils/format';

const PAGE_SIZE = 25;

export const AdminWaitlistPage = () => {
  const toast = useToast();
  const [status, setStatus] = useState('active');
  const [zoneId, setZoneId] = useState('');
  const [zones, setZones] = useState([]);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getAdminWaitlist({ status, zoneId, page, pageSize: PAGE_SIZE });
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [status, zoneId, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [status, zoneId]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      const res = await api.cancelAdminWaitlistEntry(cancelTarget.id);
      toast.success(res.message);
      setCancelTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="res-page">
      <PageHeader
        title="Waitlist"
        description="Drivers pre-booking a time window. When a slot frees up the next matching driver is notified."
      />

      <div className="res-filter-bar">
        <Select
          label="Status"
          groupClassName="res-form-group--flush"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            { value: 'active', label: 'Waiting or notified' },
            { value: 'waiting', label: 'Waiting' },
            { value: 'notified', label: 'Notified' },
            { value: 'fulfilled', label: 'Booked' },
            { value: 'expired', label: 'Offer expired' },
            { value: 'cancelled', label: 'Cancelled' },
            { value: 'all', label: 'Everything' },
          ]}
        />
        <Select
          label="Zone"
          groupClassName="res-form-group--flush"
          value={zoneId}
          onChange={(e) => setZoneId(e.target.value)}
          options={[
            { value: '', label: 'Any zone' },
            ...zones.map((z) => ({ value: String(z.id), label: z.name })),
          ]}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <Table
            caption="Waitlist entries"
            isLoading={isLoading}
            columns={[
              {
                key: 'driver',
                header: 'Driver',
                render: (pb) => (
                  <div>
                    <span className="res-cell-primary">{pb.user?.fullName}</span>
                    <span className="res-cell-secondary">{pb.user?.email}</span>
                  </div>
                ),
              },
              {
                key: 'vehicle',
                header: 'Vehicle',
                render: (pb) => (
                  <div>
                    <span className="res-cell-primary">{pb.vehicle?.plateNumber}</span>
                    <span className="res-cell-secondary">{pb.vehicle?.type}</span>
                  </div>
                ),
              },
              {
                key: 'window',
                header: 'Wanted window',
                render: (pb) => (
                  <div>
                    <span className="res-cell-primary">{formatDate(pb.startTime)}</span>
                    <span className="res-cell-secondary">{formatTimeRange(pb.startTime, pb.endTime)}</span>
                  </div>
                ),
              },
              {
                key: 'zone',
                header: 'Preference',
                render: (pb) => pb.zone?.name || 'Any zone',
              },
              {
                key: 'slot',
                header: 'Offer',
                render: (pb) =>
                  pb.slot ? (
                    <div>
                      <span className="res-cell-primary">{pb.slot.slotNumber}</span>
                      {pb.expiresAt && <span className="res-cell-secondary">until {formatDateTime(pb.expiresAt)}</span>}
                    </div>
                  ) : (
                    <span className="res-text-muted">—</span>
                  ),
              },
              { key: 'status', header: 'Status', render: (pb) => <span className="res-chip">{pb.status}</span> },
              {
                key: 'actions',
                header: '',
                align: 'right',
                render: (pb) =>
                  ['waiting', 'notified'].includes(pb.status) ? (
                    <Button size="sm" variant="outline" onClick={() => setCancelTarget(pb)}>
                      Remove
                    </Button>
                  ) : null,
              },
            ]}
            data={items}
            keyExtractor={(pb) => pb.id}
            empty={<EmptyState icon="bell" title="No waitlist entries" description="Drivers join the waitlist when every matching slot is taken." />}
          />
          <Pagination
            currentPage={page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            pageSize={PAGE_SIZE}
            noun="entry"
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmModal
        isOpen={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        isLoading={isCancelling}
        variant="danger"
        title="Remove from waitlist?"
        message={
          cancelTarget ? (
            <>
              <strong>{cancelTarget.user?.fullName}</strong> will lose their place in line for{' '}
              {formatDate(cancelTarget.startTime)} {formatTimeRange(cancelTarget.startTime, cancelTarget.endTime)}.
            </>
          ) : null
        }
        confirmLabel="Remove"
      />
    </div>
  );
};
