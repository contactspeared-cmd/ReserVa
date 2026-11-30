import { query } from '../config/db.js';
import { autoExpireOldReservations } from './reservationController.js';

export const adminController = {
  // GET /api/admin/stats — aggregate live numbers for the admin dashboard
  async getStats(req, res) {
    try {
      await autoExpireOldReservations();

      // 1. Total slots
      const slotsTotalRes = await query('SELECT COUNT(*) FROM slots');
      const totalSlots = parseInt(slotsTotalRes.rows[0]?.count || 0, 10);

      // 2. Reservation counts by status
      const resCountRes = await query(`
        SELECT status, COUNT(*) AS count
        FROM reservations
        GROUP BY status
      `);
      const countsByStatus = {};
      resCountRes.rows.forEach(r => {
        countsByStatus[r.status] = parseInt(r.count, 10);
      });

      const reservedCount = countsByStatus['reserved'] || 0;
      const occupiedCount = countsByStatus['occupied'] || 0;
      const expiredCount = countsByStatus['expired'] || 0;

      // Available slots = total slots - (currently reserved + currently occupied)
      const availableCount = Math.max(0, totalSlots - (reservedCount + occupiedCount));

      // 3. Zone usage
      const zoneUsageRes = await query(`
        SELECT z.id, z.name, z.vehicle_type, z.capacity,
               COUNT(DISTINCT s.id) AS slot_count,
               COUNT(DISTINCT CASE WHEN r.status IN ('reserved', 'occupied') THEN r.slot_id END) AS in_use
        FROM zones z
        LEFT JOIN slots s ON s.zone_id = z.id
        LEFT JOIN reservations r ON r.slot_id = s.id AND r.status IN ('reserved', 'occupied')
        GROUP BY z.id, z.name, z.vehicle_type, z.capacity
        ORDER BY z.name ASC
      `);

      const zoneUsage = zoneUsageRes.rows.map(z => {
        const slotCount = parseInt(z.slot_count, 10);
        const inUse = parseInt(z.in_use, 10);
        const pct = slotCount > 0 ? Math.round((inUse / slotCount) * 100) : 0;
        return {
          id: z.id,
          name: z.name,
          vehicleType: z.vehicle_type,
          capacity: z.capacity,
          slotsCount: slotCount,
          inUse,
          pct
        };
      });

      // 4. Recent reservations (last 5)
      const recentRes = await query(`
        SELECT r.id, r.status, r.start_time, r.end_time, r.created_at,
               u.name AS user_name, u.email AS user_email,
               v.plate_number, s.slot_code, z.name AS zone_name
        FROM reservations r
        JOIN users u ON u.id = r.user_id
        LEFT JOIN vehicles v ON v.id = r.vehicle_id
        LEFT JOIN slots s ON s.id = r.slot_id
        LEFT JOIN zones z ON z.id = s.zone_id
        ORDER BY r.created_at DESC
        LIMIT 5
      `);

      // 5. Vehicle verification summary
      const vehicleStatsRes = await query(`
        SELECT verification_status, COUNT(*) AS count
        FROM vehicles
        GROUP BY verification_status
      `);
      const vehicleStats = { pending: 0, verified: 0, rejected: 0 };
      vehicleStatsRes.rows.forEach(v => {
        const key = (v.verification_status || 'pending').toLowerCase();
        vehicleStats[key] = parseInt(v.count, 10);
      });

      return res.status(200).json({
        stats: {
          totalSlots,
          available: availableCount,
          reserved: reservedCount,
          occupied: occupiedCount,
          expired: expiredCount,
        },
        zoneUsage,
        recentReservations: recentRes.rows,
        vehicleStats
      });
    } catch (err) {
      console.error('Admin getStats error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // GET /api/admin/reports — detailed parking counts by daily, weekly, monthly
  async getReports(req, res) {
    try {
      await autoExpireOldReservations();

      // 1. Overall totals
      const totalsRes = await query(`
        SELECT
          COUNT(*) FILTER (WHERE status IN ('occupied', 'completed')) AS total_actual_parked,
          COUNT(*) AS total_reservations,
          COUNT(*) FILTER (WHERE status = 'expired') AS total_no_shows,
          COUNT(*) FILTER (WHERE status = 'cancelled') AS total_cancelled
        FROM reservations
      `);

      // 2. Daily breakdown (last 14 days)
      const dailyRes = await query(`
        SELECT
          TO_CHAR(d.day, 'YYYY-MM-DD') AS date,
          TO_CHAR(d.day, 'Dy, Mon DD') AS formatted_date,
          COUNT(r.id) FILTER (WHERE r.status IN ('occupied', 'completed')) AS parked_count,
          COUNT(r.id) AS reservation_count
        FROM generate_series(
          CURRENT_DATE - INTERVAL '13 days',
          CURRENT_DATE,
          '1 day'::interval
        ) d(day)
        LEFT JOIN reservations r ON DATE(r.start_time) = DATE(d.day)
        GROUP BY d.day
        ORDER BY d.day DESC
      `);

      // 3. Weekly breakdown (last 8 weeks)
      const weeklyRes = await query(`
        SELECT
          TO_CHAR(DATE_TRUNC('week', w.week_date), 'YYYY-"W"IW') AS week_key,
          'Week of ' || TO_CHAR(DATE_TRUNC('week', w.week_date), 'Mon DD, YYYY') AS formatted_week,
          COUNT(r.id) FILTER (WHERE r.status IN ('occupied', 'completed')) AS parked_count,
          COUNT(r.id) AS reservation_count
        FROM generate_series(
          DATE_TRUNC('week', CURRENT_DATE - INTERVAL '7 weeks'),
          DATE_TRUNC('week', CURRENT_DATE),
          '1 week'::interval
        ) w(week_date)
        LEFT JOIN reservations r ON DATE_TRUNC('week', r.start_time) = DATE_TRUNC('week', w.week_date)
        GROUP BY w.week_date
        ORDER BY w.week_date DESC
      `);

      // 4. Monthly breakdown (last 6 months)
      const monthlyRes = await query(`
        SELECT
          TO_CHAR(m.month_date, 'YYYY-MM') AS month_key,
          TO_CHAR(m.month_date, 'FMMonth YYYY') AS formatted_month,
          COUNT(r.id) FILTER (WHERE r.status IN ('occupied', 'completed')) AS parked_count,
          COUNT(r.id) AS reservation_count
        FROM generate_series(
          DATE_TRUNC('month', CURRENT_DATE - INTERVAL '5 months'),
          DATE_TRUNC('month', CURRENT_DATE),
          '1 month'::interval
        ) m(month_date)
        LEFT JOIN reservations r ON DATE_TRUNC('month', r.start_time) = DATE_TRUNC('month', m.month_date)
        GROUP BY m.month_date
        ORDER BY m.month_date DESC
      `);

      // 5. Summary metrics
      const summaryRes = await query(`
        SELECT
          COUNT(id) FILTER (WHERE status IN ('occupied', 'completed') AND DATE(start_time) = CURRENT_DATE) AS today_parked,
          COUNT(id) FILTER (WHERE status IN ('occupied', 'completed') AND DATE_TRUNC('week', start_time) = DATE_TRUNC('week', CURRENT_DATE)) AS this_week_parked,
          COUNT(id) FILTER (WHERE status IN ('occupied', 'completed') AND DATE_TRUNC('month', start_time) = DATE_TRUNC('month', CURRENT_DATE)) AS this_month_parked
        FROM reservations
      `);

      return res.status(200).json({
        summary: summaryRes.rows[0] || { today_parked: 0, this_week_parked: 0, this_month_parked: 0 },
        totals: totalsRes.rows[0] || {},
        daily: dailyRes.rows,
        weekly: weeklyRes.rows,
        monthly: monthlyRes.rows
      });
    } catch (err) {
      console.error('Admin getReports error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
};
