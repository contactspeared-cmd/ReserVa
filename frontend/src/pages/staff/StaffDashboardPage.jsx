import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Icon } from '../../components/common/Icon';
import { OccupancyDonutChart } from '../../components/common/Charts';

const kpiCardStyle = (border, background) => ({
  borderRadius: 'var(--radius-card)',
  border: `1px solid ${border}`,
  background,
  padding: '16px',
  boxShadow: 'var(--shadow-card)',
});

export const StaffDashboardPage = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const { socket, socketConnected } = useAuth();

  const fetchDashboard = async (showLoader = false) => {
    try {
      if (showLoader) setIsLoading(true);
      setError(null);
      const res = await api.getStaffDashboard();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load staff dashboard.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleUpdate = () => fetchDashboard();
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
      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid #FECACA', background: '#FEF2F2', padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '12px' }}>
        <Icon name="warning" size={32} />
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#991B1B', margin: 0 }}>Unable to Load Staff Dashboard</h2>
          <p style={{ fontSize: '13px', color: '#B91C1C', margin: '4px 0 0 0' }}>{error}</p>
        </div>
        <Button variant="primary" onClick={() => fetchDashboard(true)}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;

  const { zone, slotStats, kpis, recentReservations, staffMembers } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>Staff Operations Dashboard</h1>
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
            Manage your assigned parking zone, slots, and reservations
          </p>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '999px', background: socketConnected ? '#F0FDF4' : '#FEF2F2', padding: '4px 12px', fontSize: '12px', fontWeight: 600, color: socketConnected ? '#166534' : '#991B1B', border: `1px solid ${socketConnected ? '#BBF7D0' : '#FECACA'}` }}>
          <span style={{ height: '8px', width: '8px', borderRadius: '50%', background: socketConnected ? '#16A34A' : '#DC2626', display: 'inline-block' }} />
          {socketConnected ? 'Live Socket Sync' : 'Socket Disconnected'}
        </span>
      </div>

      <div style={{ borderRadius: 'var(--radius-card)', border: '1px solid var(--color-border)', background: 'var(--color-surface)', padding: '20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', boxShadow: 'var(--shadow-card)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', height: '44px', width: '44px', alignItems: 'center', justifyContent: 'center', borderRadius: '12px', background: 'var(--color-primary-tint)', color: 'var(--color-primary)' }}>
            <Icon name="map" size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--color-text)', margin: 0 }}>{zone.name}</h2>
            <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
              {zone.location} · Hours: {zone.operatingHours}
            </p>
          </div>
        </div>
        <Badge status={zone.status === 'open' ? 'Available' : 'Occupied'} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' }}>
        <div style={kpiCardStyle('#BBF7D0', 'rgba(240, 253, 244, 0.5)')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#15803D' }}>Available</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: '#166534' }}>{slotStats.available}</div>
          <span style={{ fontSize: '11px', color: '#16A34A', marginTop: '2px', display: 'block' }}>Ready to book</span>
        </div>

        <div style={kpiCardStyle('#FECDD3', 'rgba(253, 236, 238, 0.5)')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-primary)' }}>Reserved</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-primary)' }}>{slotStats.reserved}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-primary)', opacity: 0.8, marginTop: '2px', display: 'block' }}>Pending arrival</span>
        </div>

        <div style={kpiCardStyle('var(--color-border)', '#FAFAFA')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#52525B' }}>Occupied</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{slotStats.occupied}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Parked now</span>
        </div>

        <div style={kpiCardStyle('#FDE68A', 'rgba(255, 251, 235, 0.5)')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#92400E' }}>Maintenance</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: '#78350F' }}>{slotStats.maintenance}</div>
          <span style={{ fontSize: '11px', color: '#B45309', marginTop: '2px', display: 'block' }}>Out of service</span>
        </div>

        <div style={kpiCardStyle('var(--color-border)', '#fff')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>Active Reservations</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{kpis.activeCount}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Reserved or parked</span>
        </div>

        <div style={kpiCardStyle('var(--color-border)', '#fff')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>Today&apos;s Bookings</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{kpis.todayReservations}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Scheduled today</span>
        </div>

        <div style={kpiCardStyle('var(--color-border)', '#fff')}>
          <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--color-text-muted)' }}>Pending Arrivals</span>
          <div style={{ marginTop: '4px', fontSize: '24px', fontWeight: 900, color: 'var(--color-text)' }}>{kpis.pendingArrivals}</div>
          <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px', display: 'block' }}>Awaiting check-in</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        <Card title="Zone Occupancy" subtitle="Live slot distribution in your assigned zone">
          <OccupancyDonutChart
            segments={[
              { label: 'Available', count: slotStats.available, color: '#16A34A' },
              { label: 'Reserved', count: slotStats.reserved, color: 'var(--color-primary)' },
              { label: 'Occupied', count: slotStats.occupied, color: '#52525B' },
              { label: 'Maintenance', count: slotStats.maintenance, color: '#F59E0B' },
            ]}
          />
        </Card>

        <Card title="Recent Reservations" subtitle="Latest bookings in your zone">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '4px' }}>
            {recentReservations.length === 0 ? (
              <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', padding: '16px 0', textAlign: 'center' }}>No reservations yet.</p>
            ) : (
              recentReservations.map((r) => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '12px', border: '1px solid #F4F4F5', fontSize: '12px' }}>
                  <div>
                    <span style={{ fontWeight: 700, color: 'var(--color-text)', display: 'block' }}>{r.user?.fullName}</span>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>
                      Slot {r.slot?.slotNumber} ({r.vehicle?.plateNumber}) · {new Date(r.startTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <Badge status={r.status} size="sm" />
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Card title="Staff Assigned to This Zone" subtitle="Staff accounts managing this parking area">
        {staffMembers.length === 0 ? (
          <p style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>No staff accounts are assigned to this zone.</p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {staffMembers.map((member) => (
              <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', borderRadius: '10px', border: '1px solid #F4F4F5', padding: '10px 12px', fontSize: '12px' }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--color-primary-tint)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                  {member.fullName.charAt(0)}
                </div>
                <div>
                  <span style={{ display: 'block', fontWeight: 700, color: 'var(--color-text)' }}>{member.fullName}</span>
                  <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{member.email} · {member.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
