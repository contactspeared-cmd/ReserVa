import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { OccupancyDonutChart } from '../../components/common/Charts';
import { Icon } from '../../components/common/Icon';
import { Button } from '../../components/common/Button';

export const AdminDashboardPage = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const { socket, socketConnected } = useAuth();

  const fetchDashboard = async (showLoader = false) => {
    try {
      if (showLoader) setIsLoading(true);
      setError(null);
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      console.error('Failed to load admin dashboard:', err);
      setError(err.message || 'Failed to load administrator dashboard.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => {
      fetchDashboard();
    };
    socket.on('slot:updated', handleUpdate);
    socket.on('reservation:changed', handleUpdate);

    return () => {
      socket.off('slot:updated', handleUpdate);
      socket.off('reservation:changed', handleUpdate);
    };
  }, [socket]);

  if (isLoading && !data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ height: '32px', width: '256px', background: 'var(--color-border)', borderRadius: '6px', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} style={{ height: '112px', borderRadius: 'var(--radius-card)', background: '#fff', border: '1px solid var(--color-border)', animation: 'res-pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div
        style={{
          borderRadius: 'var(--radius-card)',
          border: '1px solid #FECACA',
          background: '#FEF2F2',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '12px',
        }}
      >
        <Icon name="warning" size={32} />
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#991B1B', margin: 0 }}>
            Unable to Load Dashboard
          </h2>
          <p style={{ fontSize: '13px', color: '#B91C1C', margin: '4px 0 0 0' }}>
            {error}
          </p>
        </div>
        <Button variant="primary" onClick={() => fetchDashboard(true)}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;

  const { kpis, reports, zones, staff, recentActivity } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>
            Administrator Dashboard
          </h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            WMSU ReserVa Campus Parking Overview & Management KPIs
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              borderRadius: '999px',
              background: socketConnected ? '#F0FDF4' : '#FEF2F2',
              padding: '4px 12px',
              fontSize: '12px',
              fontWeight: 600,
              color: socketConnected ? '#166534' : '#991B1B',
              border: `1px solid ${socketConnected ? '#BBF7D0' : '#FECACA'}`,
            }}
          >
            <span
              style={{
                height: '8px',
                width: '8px',
                borderRadius: '50%',
                background: socketConnected ? '#16A34A' : '#DC2626',
                display: 'inline-block',
              }}
            />
            {socketConnected ? 'Live Socket Sync' : 'Socket Disconnected'}
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' }}>
        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>Total Slots</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{kpis.totalSlots}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Campus A & B</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid #BBF7D0', background: 'rgba(240, 253, 244, 0.5)', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#15803D' }}>Available</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: '#166534' }}>{kpis.availableSlots}</div>
          <span style={{ fontSize: '11px', color: '#16A34A', marginTop: '2px', display: 'block' }}>Ready to book</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#FAFAFA', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#52525B' }}>Occupied</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{kpis.occupiedSlots}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Parked on campus</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid #FECDD3', background: 'rgba(253, 236, 238, 0.5)', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-primary)' }}>Reserved</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-primary)' }}>{kpis.reservedSlots}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-primary)', opacity: 0.8, marginTop: '2px', display: 'block' }}>Pending arrival</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid #FDE68A', background: 'rgba(255, 251, 235, 0.5)', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#92400E' }}>Pending Review</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: '#78350F' }}>{kpis.pendingVehiclesCount}</div>
          <span style={{ fontSize: '11px', color: '#B45309', marginTop: '2px', display: 'block' }}>OR/CR queue</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>Maintenance</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: '#3F3F46' }}>{kpis.maintenanceSlots}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Disabled slots</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid #FED7AA', background: 'rgba(255, 247, 237, 0.6)', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#9A3412' }}>Staff Accounts</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: '#7C2D12' }}>{kpis.staffCount}</div>
          <span style={{ fontSize: '11px', color: '#C2410C', marginTop: '2px', display: 'block' }}>Zone managers</span>
        </div>

        <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '16px', boxShadow: 'var(--shadow-card)' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>Waitlist</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{kpis.waitingPreBookings}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Pre-booking queue</span>
        </div>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: '#fff', padding: '20px', boxShadow: 'var(--shadow-card)' }}>
        <h2 style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-primary)', margin: '0 0 12px 0' }}>
          University Parking Utilization Reports
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div style={{ borderRadius: '12px', background: '#FAFAFA', padding: '16px', border: '1px solid #F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', fontWeight: 500 }}>Daily Parkings Today</span>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-text)', marginTop: '2px' }}>{reports.dailyParkings}</div>
            </div>
            <div style={{ height: '36px', width: '36px', borderRadius: '12px', background: '#DCFCE7', color: '#15803D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="check" size={20} />
            </div>
          </div>

          <div style={{ borderRadius: '12px', background: '#FAFAFA', padding: '16px', border: '1px solid #F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', fontWeight: 500 }}>Weekly Total Parkings</span>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-text)', marginTop: '2px' }}>{reports.weeklyParkings}</div>
            </div>
            <div style={{ height: '36px', width: '36px', borderRadius: '12px', background: 'var(--color-primary-tint)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="calendar" size={20} />
            </div>
          </div>

          <div style={{ borderRadius: '12px', background: '#FAFAFA', padding: '16px', border: '1px solid #F4F4F5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontSize: '12px', color: 'var(--color-text-muted)', fontWeight: 500 }}>Monthly Campus Utilization</span>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-text)', marginTop: '2px' }}>{reports.monthlyParkings}</div>
            </div>
            <div style={{ height: '36px', width: '36px', borderRadius: '12px', background: '#DBEAFE', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chart" size={20} />
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        <Card title="Overall Campus Occupancy" subtitle="Real-time distribution across all campus zones">
          <OccupancyDonutChart
            segments={[
              { label: 'Available', count: kpis.availableSlots, color: '#16A34A' },
              { label: 'Occupied', count: kpis.occupiedSlots, color: '#52525B' },
              { label: 'Reserved', count: kpis.reservedSlots, color: 'var(--color-primary)' },
              { label: 'Maintenance', count: kpis.maintenanceSlots, color: '#F59E0B' },
            ]}
          />
        </Card>

        <Card title="Zone Live Occupancy Breakdown" subtitle="Campus A and Campus B grounds real-time capacity">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '4px' }}>
            {zones.map((z) => {
              const pct = z.totalSlots > 0 ? Math.round((z.occupiedSlots / z.totalSlots) * 100) : 0;
              return (
                <div key={z.id} style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px', borderRadius: '12px', background: '#FAFAFA', border: '1px solid #F4F4F5' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{z.name}</span>
                    <span style={{ fontWeight: 600, color: '#52525B' }}>
                      {z.occupiedSlots} occupied / {z.availableSlots} free ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: '8px', width: '100%', borderRadius: '999px', background: '#E4E4E7', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        borderRadius: '999px',
                        background: 'var(--color-primary)',
                        transition: 'width 0.5s',
                        width: `${pct}%`,
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--color-text-muted)' }}>
                    <span>Capacity: {z.totalSlots} slots</span>
                    <span>{z.location}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card title="Staff & Zone Assignments" subtitle="Parking staff accounts and the zone each one manages">
        {staff.length === 0 ? (
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', padding: '12px 0', textAlign: 'center', margin: 0 }}>
            No staff accounts yet. Promote a user to staff from User, Staff & Admin Accounts.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', paddingTop: '4px' }}>
            {staff.map((member) => (
              <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', borderRadius: '12px', border: '1px solid #F4F4F5', background: 'rgba(250,250,250,0.5)' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#FEF3C7', color: '#92400E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '13px', flexShrink: 0 }}>
                  {member.fullName.charAt(0)}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--color-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {member.fullName}
                  </span>
                  <span style={{ display: 'block', fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    {member.assignedZone?.name || 'No zone assigned'}
                  </span>
                </div>
                <Badge status={member.status === 'active' ? 'Verified' : 'Rejected'} size="sm" />
              </div>
            ))}
          </div>
        )}
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        <Card title="Recent Reservations" subtitle="Latest bookings across campus">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
            {recentActivity.reservations.length === 0 ? (
              <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', padding: '16px 0', textAlign: 'center' }}>No recent reservations.</p>
            ) : (
              recentActivity.reservations.map((r) => (
                <div
                  key={r.id}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '12px', border: '1px solid #F4F4F5', fontSize: '12px' }}
                >
                  <div>
                    <span style={{ fontWeight: 700, color: 'var(--color-text)', display: 'block' }}>{r.user?.fullName}</span>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>
                      Slot {r.slot?.slotNumber} ({r.vehicle?.plateNumber}) · {r.slot?.zone?.name}
                    </span>
                  </div>
                  <Badge status={r.status} size="sm" />
                </div>
              ))
            )}
          </div>
        </Card>

        <Card title="Security & Admin Audit Logs" subtitle="Immutable administrative actions log">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
            {recentActivity.auditLogs.length === 0 ? (
              <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', padding: '16px 0', textAlign: 'center' }}>No audit logs recorded yet.</p>
            ) : (
              recentActivity.auditLogs.map((log) => (
                <div
                  key={log.id}
                  style={{ padding: '12px', borderRadius: '12px', border: '1px solid #F4F4F5', background: 'rgba(250, 250, 250, 0.5)', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.5px', fontSize: '10px' }}>
                      {log.action}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p style={{ color: '#3F3F46', fontSize: '11px', margin: 0, lineHeight: 1.3 }}>{log.details}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
