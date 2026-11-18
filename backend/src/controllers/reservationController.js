import { query, pool } from '../config/db.js';

export const reservationController = {
  // GET /api/reservations — list reservations
  // Admins see all; regular users see only their own
  async listReservations(req, res) {
    try {
      let sql, params;
      const userRole = req.user?.role || 'admin';
      const userId = req.user?.id || 1;

      if (userRole === 'admin') {
        sql = `
          SELECT r.id, r.user_id, r.vehicle_id, r.slot_id,
                 r.start_time, r.end_time, r.status, r.created_at,
                 u.name AS user_name, u.email AS user_email,
                 v.plate_number, v.vehicle_type,
                 s.slot_code, z.name AS zone_name
          FROM reservations r
          JOIN users u ON u.id = r.user_id
          JOIN vehicles v ON v.id = r.vehicle_id
          JOIN slots s ON s.id = r.slot_id
          JOIN zones z ON z.id = s.zone_id
          ORDER BY r.created_at DESC
        `;
        params = [];
      } else {
        sql = `
          SELECT r.id, r.user_id, r.vehicle_id, r.slot_id,
                 r.start_time, r.end_time, r.status, r.created_at,
                 v.plate_number, v.vehicle_type,
                 s.slot_code, z.name AS zone_name
          FROM reservations r
          JOIN vehicles v ON v.id = r.vehicle_id
          JOIN slots s ON s.id = r.slot_id
          JOIN zones z ON z.id = s.zone_id
          WHERE r.user_id = $1
          ORDER BY r.created_at DESC
        `;
        params = [userId];
      }

      const result = await query(sql, params);
      return res.status(200).json({ reservations: result.rows });
    } catch (err) {
      console.error('List reservations error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // POST /api/reservations — create a reservation with transactional conflict prevention
  async createReservation(req, res) {
    let client;
    try {
      const { vehicle_id, slot_id, start_time, end_time } = req.body;
      const userId = req.user?.id || 1;

      if (!vehicle_id || !slot_id || !start_time || !end_time) {
        return res.status(400).json({ message: 'vehicle_id, slot_id, start_time, and end_time are required' });
      }

      const start = new Date(start_time);
      const end = new Date(end_time);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ message: 'start_time and end_time must be valid ISO dates' });
      }
      if (end <= start) {
        return res.status(400).json({ message: 'end_time must be after start_time' });
      }

      // Duration cannot exceed 24 hours
      const durationHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      if (durationHours > 24) {
        return res.status(400).json({ message: 'Reservation duration cannot exceed 24 hours' });
      }

      client = await pool.connect();
      await client.query('BEGIN');

      // Verify the vehicle belongs to the user and is verified (or allow admin)
      let vehicleType = null;
      if (req.user?.role !== 'admin') {
        const vehicleCheck = await client.query(
          'SELECT id, vehicle_type, verification_status FROM vehicles WHERE id = $1 AND user_id = $2',
          [vehicle_id, userId]
        );
        if (vehicleCheck.rows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(404).json({ message: 'Vehicle not found or does not belong to you' });
        }
        if ((vehicleCheck.rows[0].verification_status || '').toLowerCase() !== 'verified') {
          await client.query('ROLLBACK');
          return res.status(400).json({ message: 'Only verified vehicles can be used to reserve a parking slot' });
        }
        vehicleType = vehicleCheck.rows[0].vehicle_type;
      } else {
        const vehicleCheck = await client.query('SELECT vehicle_type FROM vehicles WHERE id = $1', [vehicle_id]);
        if (vehicleCheck.rows.length > 0) {
          vehicleType = vehicleCheck.rows[0].vehicle_type;
        }
      }

      // Verify slot exists, lock slot row to serialize concurrent booking, and inspect zone type
      const slotCheck = await client.query(
        `SELECT s.id, s.status, z.vehicle_type AS zone_vehicle_type
         FROM slots s
         JOIN zones z ON z.id = s.zone_id
         WHERE s.id = $1 FOR UPDATE`,
        [slot_id]
      );
      if (slotCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Slot not found' });
      }
      if (slotCheck.rows[0].status !== 'active') {
        await client.query('ROLLBACK');
        return res.status(400).json({ message: 'Slot is not available (maintenance or disabled)' });
      }

      // Zone vehicle compatibility check
      const zoneVehicleType = slotCheck.rows[0].zone_vehicle_type;
      if (vehicleType && zoneVehicleType && zoneVehicleType.toLowerCase() !== 'all') {
        if (vehicleType.toLowerCase() !== zoneVehicleType.toLowerCase()) {
          await client.query('ROLLBACK');
          return res.status(400).json({
            message: `Vehicle type mismatch: slot is designated for ${zoneVehicleType}s, but vehicle is ${vehicleType}`
          });
        }
      }

      // Double-booking check: reject if any active reservation overlaps with this time window
      const overlap = await client.query(
        `SELECT id FROM reservations
         WHERE slot_id = $1
           AND status IN ('reserved', 'occupied')
           AND start_time < $3
           AND end_time > $2`,
        [slot_id, start.toISOString(), end.toISOString()]
      );
      if (overlap.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ message: 'Slot is already reserved during this time period' });
      }

      const result = await client.query(
        `INSERT INTO reservations (user_id, vehicle_id, slot_id, start_time, end_time, status)
         VALUES ($1, $2, $3, $4, $5, 'reserved')
         RETURNING id, user_id, vehicle_id, slot_id, start_time, end_time, status, created_at`,
        [userId, vehicle_id, slot_id, start.toISOString(), end.toISOString()]
      );

      await client.query('COMMIT');
      return res.status(201).json({ reservation: result.rows[0] });
    } catch (err) {
      if (client) {
        try { await client.query('ROLLBACK'); } catch {}
      }
      console.error('Create reservation error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    } finally {
      if (client) client.release();
    }
  },

  // PATCH /api/reservations/:id/cancel — cancel a reservation
  async cancelReservation(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user?.id || 1;
      const userRole = req.user?.role || 'admin';

      const existing = await query('SELECT id, user_id, status FROM reservations WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Reservation not found' });
      }

      const reservation = existing.rows[0];

      if (reservation.user_id !== userId && userRole !== 'admin') {
        return res.status(403).json({ message: 'Forbidden: You can only cancel your own reservations' });
      }

      if (reservation.status === 'cancelled') {
        return res.status(400).json({ message: 'Reservation is already cancelled' });
      }
      if (reservation.status === 'completed') {
        return res.status(400).json({ message: 'Completed reservations cannot be cancelled' });
      }

      const result = await query(
        `UPDATE reservations SET status = 'cancelled' WHERE id = $1
         RETURNING id, user_id, vehicle_id, slot_id, start_time, end_time, status`,
        [id]
      );

      return res.status(200).json({ reservation: result.rows[0] });
    } catch (err) {
      console.error('Cancel reservation error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // PATCH /api/reservations/:id/occupy — confirm user has occupied the slot
  async occupyReservation(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user?.id || 1;
      const userRole = req.user?.role || 'admin';

      const existing = await query('SELECT id, user_id, status FROM reservations WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Reservation not found' });
      }

      const reservation = existing.rows[0];

      if (reservation.user_id !== userId && userRole !== 'admin') {
        return res.status(403).json({ message: 'Forbidden: You can only update your own reservations' });
      }

      if (reservation.status !== 'reserved') {
        return res.status(400).json({
          message: `Cannot mark as occupied. Current status is already "${reservation.status}".`
        });
      }

      const result = await query(
        `UPDATE reservations SET status = 'occupied' WHERE id = $1
         RETURNING id, user_id, vehicle_id, slot_id, start_time, end_time, status`,
        [id]
      );

      return res.status(200).json({
        message: 'Slot confirmed as occupied',
        reservation: result.rows[0]
      });
    } catch (err) {
      console.error('Occupy reservation error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // PATCH /api/reservations/:id/vacate — confirm user has gone out of the slot (slot becomes available)
  async vacateReservation(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user?.id || 1;
      const userRole = req.user?.role || 'admin';

      const existing = await query('SELECT id, user_id, status FROM reservations WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Reservation not found' });
      }

      const reservation = existing.rows[0];

      if (reservation.user_id !== userId && userRole !== 'admin') {
        return res.status(403).json({ message: 'Forbidden: You can only update your own reservations' });
      }

      if (reservation.status === 'completed') {
        return res.status(400).json({ message: 'Slot has already been vacated and completed' });
      }

      if (reservation.status === 'cancelled') {
        return res.status(400).json({ message: 'Reservation is cancelled' });
      }

      const result = await query(
        `UPDATE reservations SET status = 'completed' WHERE id = $1
         RETURNING id, user_id, vehicle_id, slot_id, start_time, end_time, status`,
        [id]
      );

      return res.status(200).json({
        message: 'Slot vacated successfully and is now available for new reservations',
        reservation: result.rows[0]
      });
    } catch (err) {
      console.error('Vacate reservation error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // PATCH /api/reservations/:id/status — admin updates reservation status
  async updateReservationStatus(req, res) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const allowedStatuses = ['reserved', 'occupied', 'completed', 'expired', 'cancelled'];
      if (!status || !allowedStatuses.includes(status.toLowerCase())) {
        return res.status(400).json({ message: `Status must be one of: ${allowedStatuses.join(', ')}` });
      }

      const existing = await query('SELECT id FROM reservations WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Reservation not found' });
      }

      const result = await query(
        `UPDATE reservations
         SET status = $1
         WHERE id = $2
         RETURNING id, user_id, vehicle_id, slot_id, start_time, end_time, status`,
        [status.toLowerCase(), id]
      );

      return res.status(200).json({
        message: 'Reservation status updated successfully',
        reservation: result.rows[0]
      });
    } catch (err) {
      console.error('Update reservation status error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // DELETE /api/reservations/:id — admin deletes a reservation
  async deleteReservation(req, res) {
    try {
      const { id } = req.params;
      const existing = await query('SELECT id FROM reservations WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Reservation not found' });
      }

      await query('DELETE FROM reservations WHERE id = $1', [id]);
      return res.status(200).json({ message: 'Reservation deleted successfully' });
    } catch (err) {
      console.error('Delete reservation error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
};
