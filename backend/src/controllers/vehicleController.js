import { query } from '../config/db.js';

export const vehicleController = {
  // POST /api/vehicles — add a vehicle for the logged-in user
  async addVehicle(req, res) {
    try {
      const { plate_number, vehicle_type, model } = req.body;
      if (!plate_number || !vehicle_type) {
        return res.status(400).json({ message: 'plate_number and vehicle_type are required' });
      }

      const allowedTypes = ['car', 'motorcycle', 'bicycle', 'pwd'];
      if (!allowedTypes.includes(vehicle_type.toLowerCase())) {
        return res.status(400).json({ message: `vehicle_type must be one of: ${allowedTypes.join(', ')}` });
      }

      const normalizedPlate = plate_number.toUpperCase().trim();
      const existing = await query('SELECT id FROM vehicles WHERE plate_number = $1', [normalizedPlate]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ message: 'A vehicle with this plate number is already registered' });
      }

      const userId = req.user?.id || 1;
      const result = await query(
        `INSERT INTO vehicles (user_id, plate_number, vehicle_type, model, verification_status)
         VALUES ($1, $2, $3, $4, 'pending')
         RETURNING id, user_id, plate_number, vehicle_type, model, verification_status, created_at`,
        [userId, normalizedPlate, vehicle_type.toLowerCase(), model?.trim() || null]
      );

      return res.status(201).json({ vehicle: result.rows[0] });
    } catch (err) {
      console.error('Add vehicle error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // GET /api/vehicles — list vehicles owned by the logged-in user
  async listMyVehicles(req, res) {
    try {
      const userId = req.user?.id || 1;
      const result = await query(
        `SELECT id, plate_number, vehicle_type, model, verification_status, rejection_reason, created_at, reviewed_at
         FROM vehicles
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
      );
      return res.status(200).json({ vehicles: result.rows });
    } catch (err) {
      console.error('List vehicles error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // GET /api/vehicles/all — list all submitted vehicles across campus (admin review queue)
  async listAllVehicles(req, res) {
    try {
      const result = await query(
        `SELECT v.id, v.user_id, v.plate_number, v.vehicle_type, v.model,
                v.verification_status, v.rejection_reason, v.created_at, v.reviewed_at,
                u.name AS owner_name, u.email AS owner_email
         FROM vehicles v
         JOIN users u ON u.id = v.user_id
         ORDER BY v.created_at DESC`
      );
      return res.status(200).json({ vehicles: result.rows });
    } catch (err) {
      console.error('List all vehicles error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // PATCH /api/vehicles/:id/verify — approve / verify a vehicle (admin)
  async verifyVehicle(req, res) {
    try {
      const { id } = req.params;
      const existing = await query('SELECT id FROM vehicles WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Vehicle not found' });
      }

      const result = await query(
        `UPDATE vehicles
         SET verification_status = 'verified',
             rejection_reason = NULL,
             reviewed_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, user_id, plate_number, vehicle_type, model, verification_status, rejection_reason, reviewed_at`,
        [id]
      );

      return res.status(200).json({
        message: 'Vehicle verified successfully',
        vehicle: result.rows[0]
      });
    } catch (err) {
      console.error('Verify vehicle error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // PATCH /api/vehicles/:id/reject — reject a vehicle with reason (admin)
  async rejectVehicle(req, res) {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      if (!reason || !reason.trim()) {
        return res.status(400).json({ message: 'Rejection reason is required' });
      }

      const existing = await query('SELECT id FROM vehicles WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Vehicle not found' });
      }

      const result = await query(
        `UPDATE vehicles
         SET verification_status = 'rejected',
             rejection_reason = $1,
             reviewed_at = CURRENT_TIMESTAMP
         WHERE id = $2
         RETURNING id, user_id, plate_number, vehicle_type, model, verification_status, rejection_reason, reviewed_at`,
        [reason.trim(), id]
      );

      return res.status(200).json({
        message: 'Vehicle rejected successfully',
        vehicle: result.rows[0]
      });
    } catch (err) {
      console.error('Reject vehicle error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // DELETE /api/vehicles/:id — delete a vehicle entry
  // Regular users can only delete their own vehicle; Admins can delete any vehicle.
  async deleteVehicle(req, res) {
    try {
      const { id } = req.params;
      const userRole = req.user?.role || 'user';
      const userId = req.user?.id;

      const existing = await query('SELECT id, user_id, plate_number FROM vehicles WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Vehicle entry not found' });
      }

      const vehicle = existing.rows[0];

      // Ownership check for regular users
      if (userRole !== 'admin') {
        if (!userId || vehicle.user_id !== parseInt(userId, 10)) {
          return res.status(403).json({ message: 'Forbidden: You can only delete your own registered vehicles' });
        }
      }

      await query('DELETE FROM vehicles WHERE id = $1', [id]);

      return res.status(200).json({
        message: `Vehicle ${vehicle.plate_number} deleted successfully`,
        deletedId: id
      });
    } catch (err) {
      console.error('Delete vehicle error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
};
