import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { PageHeader } from '../../components/common/PageHeader';
import { Stat, StatGrid } from '../../components/common/Stat';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Table } from '../../components/common/Table';
import { Tabs } from '../../components/common/Tabs';
import { OccupancyDonutChart, UsageBarChart } from '../../components/common/Charts';
import { ErrorState, EmptyState } from '../../components/common/EmptyState';

const RANGE_TABS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: '7 days' },
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

const STATUS_META = {
  expired: { label: 'Completed', color: '#16A34A' },
  occupied: { label: 'Parked', color: '#52525B' },
  reserved: { label: 'Reserved', color: '#A6192E' },
  cancelled: { label: 'Cancelled', color: '#9CA3AF' },
  no_show: { label: 'No-show', color: '#DC2626' },
  overstay: { label: 'Overstay', color: '#F59E0B' },
};

const VEHICLE_META = {
  car: { label: 'Car', color: '#A6192E' },
  motorcycle: { label: 'Motorcycle', color: '#2563EB' },
  pwd: { label: 'PWD', color: '#7C3AED' },
};

const fmtMinutes = (minutes) => {
  if (!minutes) return '0m';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};

const hourLabel = (hour) => `${hour % 12 || 12}${hour >= 12 ? 'PM' : 'AM'}`;

const isoDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const AdminReportsPage = () => {
  const [range, setRange] = useState('month');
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
      const res = await api.getAdminReports({
        range,
        zoneId,
        ...(range === 'custom' ? { from, to } : {}),
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [range, from, to, zoneId]);

  useEffect(() => {
    load();
  }, [load]);

  const exportDailyCsv = () => {
    if (!data) return;
    const header = ['Date', 'Total', 'Completed', 'No-show', 'Cancelled', 'Reserved', 'Parked', 'Overstay'];
    const rows = data.daily.map((d) => [
      d.day,
      d.total,
      d.expired || 0,
      d.no_show || 0,
      d.cancelled || 0,
      d.reserved || 0,
      d.occupied || 0,
      d.overstay || 0,
    ]);
    const csv = [header, ...rows].map((row) => row.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `reserva-report-${data.range.from}-to-${data.range.to}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const dailyChart = data
    ? data.daily.length > 90
      ? Object.values(
          data.daily.reduce((acc, d) => {
            const key = d.day.slice(0, 7);
            acc[key] ||= { label: key.slice(2), value: 0 };
            acc[key].value += d.total;
            return acc;
          }, {})
        )
      : data.daily.map((d) => ({ label: d.day.slice(5), value: d.total }))
    : [];

  return (
    <div className="res-page">
      <PageHeader
        title="Reports"
        description="Bookings, no-shows and utilization across campus, broken down by day, zone and hour."
        actions={
          <Button variant="outline" icon="download" onClick={exportDailyCsv} disabled={!data || data.daily.length === 0}>
            Export CSV
          </Button>
        }
      />

      <Tabs tabs={RANGE_TABS} activeTab={range} onChange={setRange} label="Report period" />

      <div className="res-filter-bar">
        {range === 'custom' && (
          <>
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
          </>
        )}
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
        {data && (
          <span className="res-text-sm res-text-muted" style={{ marginLeft: 'auto' }}>
            {data.range.from} → {data.range.to}
          </span>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : isLoading && !data ? (
        <p className="res-text-muted">Loading report…</p>
      ) : !data || data.totals.total === 0 ? (
        <EmptyState
          icon="chart"
          title="No bookings in this period"
          description="Try another period or zone."
        />
      ) : (
        <>
          <StatGrid>
            <Stat label="Bookings" value={data.totals.total} icon="ticket" hint={`${data.range.from} → ${data.range.to}`} />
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
            <Stat label="Unique drivers" value={data.uniqueDrivers} icon="users" />
            <Stat label="Average stay" value={fmtMinutes(data.averageMinutes)} icon="clock" />
            <Stat label="Total parked time" value={fmtMinutes(data.totalParkedMinutes)} icon="timer" />
            <Stat
              label="Peak day"
              value={data.peakDay ? data.peakDay.total : '—'}
              hint={data.peakDay ? data.peakDay.day : undefined}
              icon="calendar"
            />
            <Stat
              label="Busiest hour"
              value={data.busiestHour ? hourLabel(data.busiestHour.hour) : '—'}
              hint={data.busiestHour ? `${data.busiestHour.n} bookings` : undefined}
              icon="chart"
            />
          </StatGrid>

          <Card title="Bookings per day" subtitle={data.daily.length > 90 ? 'Totals per month (long range)' : 'Total bookings started each day'}>
            <UsageBarChart data={dailyChart} />
          </Card>

          <Card title="Busiest hours" subtitle="When drivers start their bookings (campus time)">
            <UsageBarChart
              data={data.hours
                .filter((h) => h.n > 0 || (h.hour >= 5 && h.hour <= 17))
                .map((h) => ({ label: `${h.hour % 12 || 12}${h.hour >= 12 ? 'p' : 'a'}`, value: h.n }))}
              color="var(--color-text-muted)"
            />
          </Card>

          <div className="res-grid-2">
            <Card title="Bookings by outcome" subtitle="Share of every booking in this period">
              <OccupancyDonutChart
                size={190}
                totalLabel="Bookings"
                segments={data.statusBreakdown.map((s) => ({
                  label: STATUS_META[s.status]?.label || s.status,
                  count: s.n,
                  color: STATUS_META[s.status]?.color || '#71717A',
                }))}
              />
            </Card>

            <Card title="Bookings by vehicle" subtitle="Which vehicle types are parking">
              {data.vehicleTypes.length === 0 ? (
                <p className="res-text-sm res-text-muted">No vehicle data for this period.</p>
              ) : (
                <OccupancyDonutChart
                  size={190}
                  totalLabel="Bookings"
                  segments={data.vehicleTypes.map((v) => ({
                    label: VEHICLE_META[v.type]?.label || v.type,
                    count: v.n,
                    color: VEHICLE_META[v.type]?.color || '#71717A',
                  }))}
                />
              )}
            </Card>
          </div>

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
              columns={[
                { key: 'day', header: 'Day' },
                { key: 'total', header: 'Bookings', align: 'right', render: (d) => <span className="res-nums">{d.total}</span> },
                { key: 'expired', header: 'Completed', align: 'right', render: (d) => <span className="res-nums">{d.expired}</span> },
                { key: 'no_show', header: 'No-shows', align: 'right', render: (d) => <span className="res-nums">{d.no_show}</span> },
                { key: 'cancelled', header: 'Cancelled', align: 'right', render: (d) => <span className="res-nums">{d.cancelled}</span> },
                { key: 'occupied', header: 'Parked', align: 'right', render: (d) => <span className="res-nums">{d.occupied}</span> },
              ]}
              data={data.daily}
              keyExtractor={(d) => d.day}
            />
          </Card>
        </>
      )}
    </div>
  );
};
