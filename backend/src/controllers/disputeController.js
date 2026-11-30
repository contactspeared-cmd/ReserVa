import { query } from '../config/db.js';

export const disputeController = {
  // POST /api/disputes — User files a dispute or appeal against an admin decision
  async createDispute(req, res) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const { type = 'other', reference_id, subject, description } = req.body;

      if (!subject || !subject.trim()) {
        return res.status(400).json({ message: 'Subject is required' });
      }
      if (!description || !description.trim()) {j
        return res.status(400).json({ message: 'Description of dispute is required' });
      }

      const result = await query(
        `INSERT INTO disputes (user_id, type, reference_id, subject, description, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')j
         RETURNING id, user_id, type, reference_id, subject, description, status, created_at`,
        [userId, type, reference_id ? parseInt(reference_id, 10) : null, subject.trim(), description.trim()]
      );

      return res.status(201).json({
        message: 'Dispute submitted successfully to administrators',
        dispute: result.rows[0]
      });
    } catch (err) {
      console.error('Create dispute error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // GET /api/disputes/mine — User views their filed disputes
  async getMyDisputes(req, res) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const result = await query(
        `SELECT d.id, d.type, d.reference_id, d.subject, d.description, d.status,
                d.admin_response, d.resolved_at, d.created_at, d.updated_at,
                u_res.name AS resolved_by_name
         FROM disputes d
         LEFT JOIN users u_res ON u_res.id = d.resolved_by
         WHERE d.user_id = $1
         ORDER BY d.created_at DESC`,
        [userId]
      );

      return res.status(200).json({ disputes: result.rows });
    } catch (err) {
      console.error('Get my disputes error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // GET /api/disputes/admin — Admin lists all disputes with user details
  async getAllDisputes(req, res) {
    try {
      const result = await query(
        `SELECT d.id, d.user_id, d.type, d.reference_id, d.subject, d.description, d.status,
                d.admin_response, d.resolved_at, d.created_at, d.updated_at,
                u.name AS user_name, u.email AS user_email,
                u_res.name AS resolved_by_name
         FROM disputes d
         JOIN users u ON u.id = d.user_id
         LEFT JOIN users u_res ON u_res.id = d.resolved_by
         ORDER BY 
           CASE WHEN d.status = 'pending' THEN 1
                WHEN d.status = 'in_review' THEN 2
                ELSE 3 END,
           d.created_at DESC`
      );

      return res.status(200).json({ disputes: result.rows });
    } catch (err) {
      console.error('Admin getAllDisputes error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  // PATCH /api/disputes/admin/:id — Admin updates status, resolves dispute, and provides response
  async updateDispute(req, res) {
    try {
      const adminId = req.user?.id;
      const { id } = req.params;
      const { status, admin_response, auto_verify_vehicle } = req.body;

      const allowedStatuses = ['pending', 'in_review', 'resolved', 'rejected'];
      if (status && !allowedStatuses.includes(status.toLowerCase())) {
        return res.status(400).json({ message: `Status must be one of: ${allowedStatuses.join(', ')}` });
      }

      const existing = await query('SELECT * FROM disputes WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ message: 'Dispute not found' });
      }

      const dispute = existing.rows[0];
      const newStatus = status ? status.toLowerCase() : dispute.status;
      const newResponse = admin_response !== undefined ? admin_response : dispute.admin_response;
      const isFinal = newStatus === 'resolved' || newStatus === 'rejected';

      const result = await query(
        `UPDATE disputes
         SET status = $1,
             admin_response = $2,
             resolved_by = $3,
             resolved_at = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5
         RETURNING id, user_id, type, reference_id, subject, description, status, admin_response, resolved_at, updated_at`,
        [newStatus, newResponse, adminId, isFinal ? new Date() : null, id]
      );

      // If resolving a vehicle rejection dispute and auto_verify_vehicle is checked, verify the vehicle
      if (newStatus === 'resolved' && dispute.type === 'vehicle_rejection' && dispute.reference_id && auto_verify_vehicle) {
        await query(
          `UPDATE vehicles
           SET verification_status = 'verified',
               rejection_reason = NULL,
               reviewed_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [dispute.reference_id]
        );
      }

      return res.status(200).json({
        message: 'Dispute updated successfully',
        dispute: result.rows[0]
      });
    } catch (err) {
      console.error('Update dispute error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
};
