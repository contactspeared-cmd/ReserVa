import React, { useCallback, useEffect, useState } from 'react';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { Tabs } from '../common/Tabs';
import { Pagination } from '../common/Pagination';
import { EmptyState, ErrorState } from '../common/EmptyState';
import { ReservationsTable } from './ReservationsTable';
import { useReservationActions } from './useReservationActions';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { BookingDetails } from './BookingDetails';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { toCampusDateString } from '../../utils/format';

const STATUS_TABS = [
  { id: 'active', label: 'Current and upcoming' },
  { id: 'all', label: 'All' },
  { id: 'reserved', label: 'Upcoming' },
  { id: 'occupied', label: 'Parked' },
  { id: 'overstay', label: 'Overstaying' },
  { id: 'expired', label: 'Completed' },
  { id: 'no_show', label: 'No-shows' },
  { id: 'cancelled', label: 'Cancelled' },
];

const PAGE_SIZE = 25;

/**
 * Filterable, paginated reservations list with lifecycle actions.
 * - fetchPage(params) → { reservations, pagination }
 * - perform(reservation, status, reason) → Promise
 * - zones: optional list for a zone filter (admin)
 * - scopeKey: changes force a reload (staff zone switch)
 */
export function ReservationsConsole({ fetchPage, perform, zones, showZone = false, scopeKey, onFiltersChange, defaultDate = '', defaultStatus = 'all', defaultSort = { key: 'startTime', dir: 'desc' } }) {
  const [status, setStatus] = useState(defaultStatus);
  const [viewing, setViewing] = useState(null);
  const [zoneId, setZoneId] = useState('all');
  const [date, setDate] = useState(defaultDate);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(defaultSort);

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const params = {
    status,
    zoneId,
    date,
    search: debouncedSearch,
    page,
    pageSize: PAGE_SIZE,
    sort: sort?.key || 'createdAt',
    dir: sort?.dir || 'desc',
  };
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    onFiltersChange?.({ status, zoneId, date, search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, zoneId, date, debouncedSearch]);

  const load = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setIsLoading(true);
      try {
        setError(null);
        const res = await fetchPage(JSON.parse(paramsKey));
        setRows(res.reservations || []);
        setPagination(res.pagination || { total: res.reservations?.length || 0, totalPages: 1 });
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paramsKey, scopeKey]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Any filter change returns to page 1.
  useEffect(() => {
    setPage(1);
  }, [status, zoneId, date, debouncedSearch, scopeKey]);

  useLiveRefresh(['reservation:changed'], () => load({ quiet: true }));

  const { request, busyId, dialog } = useReservationActions({ perform, onDone: () => load({ quiet: true }) });

  const hasFilters = status !== defaultStatus || zoneId !== 'all' || date || debouncedSearch;
  const clearFilters = () => {
    setStatus(defaultStatus);
    setZoneId('all');
    setDate('');
    setSearch('');
  };

  return (
    <div className="res-stack">
      <Tabs tabs={STATUS_TABS} activeTab={status} onChange={setStatus} label="Filter by status" />

      <div className="res-filter-bar">
        <Input
          groupClassName="res-filter-bar__search res-form-group--flush"
          label="Search"
          leftIcon="search"
          placeholder="Reference, name, email, plate or slot"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          type="search"
        />
        {zones && (
          <Select
            label="Zone"
            groupClassName="res-form-group--flush"
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
            options={[{ value: 'all', label: 'All zones' }, ...zones.map((z) => ({ value: String(z.id), label: z.name }))]}
          />
        )}
        <Input
          label="Start date"
          type="date"
          groupClassName="res-form-group--flush"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          helperText={date === toCampusDateString() ? 'Today' : undefined}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <ReservationsTable
            rows={rows}
            isLoading={isLoading}
            showZone={showZone}
            onAction={request}
            onView={setViewing}
            busyId={busyId}
            sort={sort}
            onSortChange={(next) => setSort(next || { key: 'createdAt', dir: 'desc' })}
            empty={
              <EmptyState
                icon="ticket"
                title={hasFilters ? 'No reservations match these filters' : 'No reservations yet'}
                description={hasFilters ? 'Try another status, date or search term.' : 'Bookings appear here as drivers reserve slots.'}
                actionLabel={hasFilters ? 'Clear filters' : undefined}
                onAction={hasFilters ? clearFilters : undefined}
              />
            }
          />
          <Pagination
            currentPage={page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            pageSize={PAGE_SIZE}
            noun="reservation"
            onPageChange={setPage}
          />
        </>
      )}

      <BookingDetails reservation={viewing} onClose={() => setViewing(null)} />
      {dialog}
    </div>
  );
}
