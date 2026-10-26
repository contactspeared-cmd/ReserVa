import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authController = {
  /**
   * POST /api/auth/register
   * Validates name, email format, password length >= 8.
   * Rejects duplicate emails (409).
   * Hashes with bcrypt and ALWAYS assigns role "user".
   */
  async register(req, res) {
    try {
      const { name, email, password } = req.body;

      if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ error: 'Full name is required' });
      }

      if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({ error: 'A valid email address is required' });
      }

      if (!password || typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long' });
      }

      const normalizedEmail = email.toLowerCase().trim();

      // Check duplicate email
      const existingUser = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
      if (existingUser.rows && existingUser.rows.length > 0) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 10);

      // ALWAYS create with role 'user', ignoring any role sent in request body
      const insertResult = await query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id, name, email, role, created_at`,
        [name.trim(), normalizedEmail, passwordHash]
      );

      const user = insertResult.rows[0];

      return res.status(201).json({
        message: 'Account registered successfully',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.created_at
        }
      });
    } catch (err) {
      console.error('Registration error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  /**
   * POST /api/auth/login
   * Verifies credentials against password_hash.
   * Returns generic 401 on failure.
   * Returns signed JWT plus user info on success.
   */
  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const normalizedEmail = String(email).toLowerCase().trim();

      const userResult = await query(
        'SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = $1',
        [normalizedEmail]
      );

      if (!userResult.rows || userResult.rows.length === 0) {
        // Generic failure message
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const user = userResult.rows[0];
      const isMatch = await bcrypt.compare(String(password), user.password_hash);

      if (!isMatch) {
        // Generic failure message
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      // Sign JWT
      const secret = process.env.JWT_SECRET || 'reserva_jwt_secret_dev_key_change_in_production';
      const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

      const token = jwt.sign(
        {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        },
        secret,
        { expiresIn }
      );

      return res.status(200).json({
        message: 'Logged in successfully',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.created_at
        }
      });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  /**
   * GET /api/auth/me
   * Returns current authenticated user from token
   */
  async me(req, res) {
    try {
      const result = await query(
        'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
        [req.user.id]
      );

      if (!result.rows || result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      const user = result.rows[0];
      return res.status(200).json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.created_at
        }
      });
    } catch (err) {
      console.error('Me endpoint error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  /**
   * POST /api/auth/logout
   */
  async logout(req, res) {
    return res.status(200).json({ message: 'Logged out successfully' });
  }
};
