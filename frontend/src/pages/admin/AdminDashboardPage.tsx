import React, { useState, useEffect } from 'react';
import { api, DashboardData } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { OccupancyChart } from '../../components/common/OccupancyChart';
import { Icon } from '../../components/common/Icon';

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { socket } = useAuth();

  const fetchDashboard = async () => {
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      console.error('Failed to load admin dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  // Real-time updates via Socket.IO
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

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-zinc-200 rounded-md animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-zinc-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const { kpis, reports, zones, recentActivity } = data;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Administrator Dashboard
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            WMSU ReserVa Campus Parking Overview & Management KPIs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
            Live Socket Sync
          </span>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Total Slots</span>
          <div className="mt-1 text-2xl font-black text-zinc-900">{kpis.totalSlots}</div>
          <span className="text-[11px] text-zinc-500 mt-0.5 block">Campus A & B</span>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Available</span>
          <div className="mt-1 text-2xl font-black text-emerald-800">{kpis.availableSlots}</div>
          <span className="text-[11px] text-emerald-600 mt-0.5 block">Ready to book</span>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Occupied</span>
          <div className="mt-1 text-2xl font-black text-zinc-900">{kpis.occupiedSlots}</div>
          <span className="text-[11px] text-zinc-500 mt-0.5 block">Parked on campus</span>
        </div>

        <div className="rounded-2xl border border-red-200 bg-[#FDECEE]/50 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#A6192E]">Reserved</span>
          <div className="mt-1 text-2xl font-black text-[#A6192E]">{kpis.reservedSlots}</div>
          <span className="text-[11px] text-[#A6192E]/70 mt-0.5 block">Pending arrival</span>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Pending Review</span>
          <div className="mt-1 text-2xl font-black text-amber-900">{kpis.pendingVehiclesCount}</div>
          <span className="text-[11px] text-amber-700 mt-0.5 block">OR/CR queue</span>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Maintenance</span>
          <div className="mt-1 text-2xl font-black text-zinc-700">{kpis.maintenanceSlots}</div>
          <span className="text-[11px] text-zinc-500 mt-0.5 block">Disabled slots</span>
        </div>
      </div>

      {/* Analytics & Reports Section (Professor's Critique: Monthly, Weekly, Daily parkings) */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E] mb-3">
          University Parking Utilization Reports
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-zinc-50 p-4 border border-zinc-100 flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-medium">Daily Parkings Today</span>
              <div className="text-xl font-extrabold text-zinc-900 mt-0.5">{reports.dailyParkings}</div>
            </div>
            <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Icon name="check" className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-xl bg-zinc-50 p-4 border border-zinc-100 flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-medium">Weekly Total Parkings</span>
              <div className="text-xl font-extrabold text-zinc-900 mt-0.5">{reports.weeklyParkings}</div>
            </div>
            <div className="h-9 w-9 rounded-xl bg-[#FDECEE] text-[#A6192E] flex items-center justify-center">
              <Icon name="calendar" className="h-5 w-5" />
            </div>
          </div>

          <div className="rounded-xl bg-zinc-50 p-4 border border-zinc-100 flex items-center justify-between">
            <div>
              <span className="text-xs text-zinc-500 font-medium">Monthly Campus Utilization</span>
              <div className="text-xl font-extrabold text-zinc-900 mt-0.5">{reports.monthlyParkings}</div>
            </div>
            <div className="h-9 w-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Icon name="chart" className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Zones Capacity Breakdown & Occupancy Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <OccupancyChart />

        <Card title="Zone Live Occupancy Breakdown" subtitle="Campus A and Campus B grounds real-time capacity">
          <div className="space-y-4 pt-1">
            {zones.map((z) => {
              const pct = z.totalSlots > 0 ? Math.round((z.occupiedSlots / z.totalSlots) * 100) : 0;
              return (
                <div key={z.id} className="space-y-1.5 p-3 rounded-xl bg-zinc-50 border border-zinc-100">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-zinc-900">{z.name}</span>
                    <span className="font-semibold text-zinc-600">
                      {z.occupiedSlots} occupied / {z.availableSlots} free ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#A6192E] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-zinc-400">
                    <span>Capacity: {z.totalSlots} slots</span>
                    <span>{z.location}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Recent Activity & Audit Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="Recent Reservations" subtitle="Latest bookings across campus">
          <div className="space-y-2.5 pt-1">
            {recentActivity.reservations.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">No recent reservations.</p>
            ) : (
              recentActivity.reservations.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-zinc-100 hover:bg-zinc-50 transition text-xs"
                >
                  <div>
                    <span className="font-bold text-zinc-900 block">{r.user?.fullName}</span>
                    <span className="text-zinc-500 text-[11px]">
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
          <div className="space-y-2.5 pt-1">
            {recentActivity.auditLogs.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">No audit logs recorded yet.</p>
            ) : (
              recentActivity.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl border border-zinc-100 bg-zinc-50/50 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#A6192E] uppercase tracking-wider text-[10px]">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-zinc-700 text-[11px] leading-snug">{log.details}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
