import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Stat, StatGrid } from '../../components/common/Stat';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Table } from '../../components/common/Table';
import { UsageBarChart } from '../../components/common/Charts';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';

const isoDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const STATUS_LABEL = {
  expired: 'Completed',
  occupied: 'Parked',
  reserved: 'Reserved',
  cancelled: 'Cancelled',
  no_show: 'No-show',
};

export const AdminReportsPage = () => {
  const [from, setFrom] = useState(isoDate(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(isoDate(new Date()));
  const [zoneId, setZoneId] = useState('');
  const [zones, setZones] = useState([]);

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getAdminReports({ from, to, zoneId });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [from, to, zoneId]);

  useEffect(() => {
    load();
  }, [load]);

  const avgLabel = data ? `${Math.floor(data.averageMinutes / 60)}h ${data.averageMinutes % 60}m` : '—';

  return (
    <div className="res-page">
      <PageHeader
        title="Reports"
        description="Bookings, no-shows and utilization across campus, broken down by day, zone and hour."
      />

      <div className="res-filter-bar">
        <Input
          label="From"
          type="date"
          groupClassName="res-form-group--flush"
          value={from}
          max={to}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Input
          label="To"
          type="date"
          groupClassName="res-form-group--flush"
          value={to}
          min={from}
          max={isoDate(new Date())}
          onChange={(e) => setTo(e.target.value)}
        />
        <Select
          label="Zone"
          groupClassName="res-form-group--flush"
          value={zoneId}
          onChange={(e) => setZoneId(e.target.value)}
          options={[
            { value: '', label: 'All zones' },
            ...zones.map((z) => ({ value: String(z.id), label: z.name })),
          ]}
        />
        <Button variant="primary" onClick={load} isLoading={isLoading}>
          Apply
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <p className="res-text-muted">Loading report…</p>
      ) : data.totals.total === 0 ? (
        <EmptyState
          icon="chart"
          title="No bookings in this period"
          description="Try a wider date range or another zone."
        />
      ) : (
        <>
          <StatGrid>
            <Stat label="Bookings" value={data.totals.total} icon="ticket" hint={`${data.range.from} to ${data.range.to}`} />
            <Stat label="Completed" value={data.totals.expired} tone="success" />
            <Stat
              label="No-shows"
              value={data.totals.no_show}
              tone="danger"
              hint={`${Math.round(data.noShowRate * 100)}% of decided bookings`}
            />
            <Stat
              label="Cancelled"
              value={data.totals.cancelled}
              hint={`${Math.round(data.cancellationRate * 100)}% of all bookings`}
            />
            <Stat label="Average stay" value={avgLabel} />
          </StatGrid>

          <Card title="Bookings per day" subtitle="Total bookings started each day">
            <UsageBarChart data={data.daily.map((d) => ({ label: d.day.slice(5), value: d.total }))} />
          </Card>

          <Card title="Busiest hours" subtitle="When drivers start their bookings (campus time)">
            <UsageBarChart
              data={data.hours
                .filter((h) => h.n > 0 || (h.hour >= 5 && h.hour <= 17))
                .map((h) => ({ label: `${h.hour % 12 || 12}${h.hour >= 12 ? 'p' : 'a'}`, value: h.n }))}
              color="var(--color-text-muted)"
            />
          </Card>

          <Card title="By zone" flush>
            <Table
              caption="Bookings by zone"
              columns={[
                { key: 'name', header: 'Zone', sortable: true },
                { key: 'total', header: 'Bookings', align: 'right', sortable: true, render: (z) => <span className="res-nums">{z.total}</span> },
                { key: 'expired', header: 'Completed', align: 'right', render: (z) => <span className="res-nums">{z.expired || 0}</span> },
                { key: 'no_show', header: 'No-shows', align: 'right', render: (z) => <span className="res-nums">{z.no_show || 0}</span> },
                { key: 'cancelled', header: 'Cancelled', align: 'right', render: (z) => <span className="res-nums">{z.cancelled || 0}</span> },
              ]}
              data={data.zones}
              keyExtractor={(z) => z.id}
              empty={<EmptyState title="No zone data" description="No bookings were recorded in this range." />}
            />
          </Card>

          <Card title="Daily detail" flush>
            <Table
              caption="Daily bookings"
              pageSize={14}
              noun="day"
              columns={[
                { key: 'day', header: 'Day' },
                { key: 'total', header: 'Bookings', align: 'right', render: (d) => <span className="res-nums">{d.total}</span> },
                { key: 'expired', header: 'Completed', align: 'right', render: (d) => <span className="res-nums">{d.expired}</span> },
                { key: 'no_show', header: 'No-shows', align: 'right', render: (d) => <span className="res-nums">{d.no_show}</span> },
                { key: 'cancelled', header: 'Cancelled', align: 'right', render: (d) => <span className="res-nums">{d.cancelled}</span> },
              ]}
              data={data.daily}
              keyExtractor={(d) => d.day}
            />
          </Card>

          <p className="res-text-sm res-text-muted">
            Status keys: {Object.values(STATUS_LABEL).join(' · ')}
          </p>
        </>
      )}
    </div>
  );
};
