import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Table } from '../../components/common/Table';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Pagination } from '../../components/common/Pagination';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { formatDateTime, ROLE_LABEL } from '../../utils/format';

const PAGE_SIZE = 25;

const ENTITY_OPTIONS = [
  { value: 'all', label: 'Everything' },
  { value: 'reservation', label: 'Reservations' },
  { value: 'slot', label: 'Slots' },
  { value: 'zone', label: 'Zones' },
  { value: 'vehicle', label: 'Vehicles' },
  { value: 'user', label: 'Accounts' },
  { value: 'settings', label: 'Settings' },
  { value: 'announcement', label: 'Announcements' },
];

export const AdminAuditLogPage = () => {
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim(), 350);
  const [entityType, setEntityType] = useState('all');
  const [actorId, setActorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState([]);
  const [actors, setActors] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getAuditLogs({
        search: debounced,
        entityType,
        actorId,
        from,
        to,
        page,
        pageSize: PAGE_SIZE,
      });
      setLogs(res.logs);
      setActors(res.actors || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [debounced, entityType, actorId, from, to, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debounced, entityType, actorId, from, to]);

  return (
    <div className="res-page">
      <PageHeader
        title="Audit log"
        description="Every administrative action, who did it and when. Entries are append-only."
      />

      <div className="res-filter-bar">
        <Input
          label="Search"
          type="search"
          leftIcon="search"
          placeholder="Action or details"
          groupClassName="res-filter-bar__search res-form-group--flush"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Type"
          groupClassName="res-form-group--flush"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          options={ENTITY_OPTIONS}
        />
        <Select
          label="Who"
          groupClassName="res-form-group--flush"
          value={actorId}
          onChange={(e) => setActorId(e.target.value)}
          options={[
            { value: '', label: 'Anyone' },
            ...actors.map((a) => ({ value: String(a.id), label: `${a.fullName} (${ROLE_LABEL[a.role] || a.role})` })),
          ]}
        />
        <Input
          label="From"
          type="date"
          groupClassName="res-form-group--flush"
          value={from}
          max={to || undefined}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Input
          label="To"
          type="date"
          groupClassName="res-form-group--flush"
          value={to}
          min={from || undefined}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <Table
            caption="Audit log"
            isLoading={isLoading}
            columns={[
              {
                key: 'createdAt',
                header: 'When',
                render: (log) => <span className="res-cell-secondary">{formatDateTime(log.createdAt)}</span>,
              },
              {
                key: 'actor',
                header: 'Who',
                render: (log) => (
                  <div>
                    <span className="res-cell-primary">{log.user?.fullName || 'System'}</span>
                    {log.user?.role && <span className="res-cell-secondary">{ROLE_LABEL[log.user.role] || log.user.role}</span>}
                  </div>
                ),
              },
              {
                key: 'action',
                header: 'Action',
                render: (log) => <code className="res-code">{log.action}</code>,
              },
              { key: 'details', header: 'Details', render: (log) => <span className="res-text-sm">{log.details || '—'}</span> },
            ]}
            data={logs}
            keyExtractor={(log) => log.id}
            empty={<EmptyState icon="file" title="No log entries match" description="Try a different search, person or date range." />}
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
    </div>
  );
};
