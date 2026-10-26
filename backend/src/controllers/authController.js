import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authController = {
  /**
   * POST /api/auth/register
   * Requires name, valid email, and password length >= 8.
   * Rejects duplicate emails with 409 and { message: "Email is already registered" }.
   * Hashing via bcrypt; ALWAYS assigns role "user" ignoring any role in body.
   * Responds 201 with { id, name, email, role }.
   */
  async register(req, res) {
    try {
      const { name, email, password } = req.body || {};

      if (!name || typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ message: 'Name is required' });
      }

      if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({ message: 'A valid email is required' });
      }

      if (!password || typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters long' });
      }

      const normalizedEmail = email.toLowerCase().trim();

      // Check for duplicate email
      const existingUser = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
      if (existingUser.rows && existingUser.rows.length > 0) {
        return res.status(409).json({ message: 'Email is already registered' });
      }

      // Hash password
      const passwordHash = await bcrypt.hash(password, 10);

      // ALWAYS create with role 'user', strictly ignoring any role provided in request body
      const insertResult = await query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id, name, email, role`,
        [name.trim(), normalizedEmail, passwordHash]
      );

      const user = insertResult.rows[0];

      return res.status(201).json({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      });
    } catch (err) {
      console.error('Registration error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  /**
   * POST /api/auth/login
   * Simple credential comparison:
   * Requires email and password; returns 400 if missing.
   * Compares password with bcrypt.compare.
   * Returns 401 with generic "Invalid email or password" if email not found or password fails.
   * Returns 200 with { id, name, email, role } on success. No tokens, no sessions, no cookies.
   */
  async login(req, res) {
    try {
      const { email, password } = req.body || {};

      if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ message: 'Email and password are required' });
      }

      const normalizedEmail = email.toLowerCase().trim();

      const userResult = await query(
        'SELECT id, name, email, password_hash, role FROM users WHERE email = $1',
        [normalizedEmail]
      );

      if (!userResult.rows || userResult.rows.length === 0) {
        // Generic failure message
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const user = userResult.rows[0];
      const isMatch = await bcrypt.compare(password, user.password_hash);

      if (!isMatch) {
        // Same generic failure message
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      // Success: return user profile without password or hash
      return res.status(200).json({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  },

  /**
   * POST /api/auth/logout
   */
  async logout(req, res) {
    return res.status(200).json({ message: 'Logged out successfully' });
  }
};
