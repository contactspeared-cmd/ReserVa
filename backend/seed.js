import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, query, initDb } from './src/config/db.js';

// Development-only demo accounts - MUST be changed before any production deployment
const DEMO_ACCOUNTS = [
  {
    name: "Juan Dela Cruz",
    email: "user@reserva.demo",
    password: "User@12345",
    role: "user"
  },
  {
    name: "Admin Reyes",
    email: "admin@reserva.demo",
    password: "Admin@12345",
    role: "admin"
  }
];

async function seed() {
  console.log('Starting idempotent demo accounts and PostgreSQL seed...');
  try {
    // 1. Ensure schema and base tables exist
    await initDb();

    const userMap = {};

    // 2. Seed Users
    for (const acc of DEMO_ACCOUNTS) {
      const normalizedEmail = acc.email.toLowerCase().trim();
      const passwordHash = await bcrypt.hash(acc.password, 10);

      const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);

      if (existing.rows && existing.rows.length > 0) {
        const updated = await query(
          `UPDATE users
           SET name = $1, password_hash = $2, role = $3, updated_at = CURRENT_TIMESTAMP
           WHERE email = $4
           RETURNING id`,
          [acc.name, passwordHash, acc.role, normalizedEmail]
        );
        userMap[acc.role] = updated.rows[0].id;
        console.log(`Updated existing demo account: [${acc.role}] ${acc.email} (id: ${updated.rows[0].id})`);
      } else {
        const inserted = await query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, $4)
           RETURNING id`,
          [acc.name, normalizedEmail, passwordHash, acc.role]
        );
        userMap[acc.role] = inserted.rows[0].id;
        console.log(`Inserted new demo account: [${acc.role}] ${acc.email} (id: ${inserted.rows[0].id})`);
      }
    }

    const demoUserId = userMap['user'];

    // 3. Seed Demo Vehicles in PostgreSQL (linked to demo user)
    if (demoUserId) {
      const demoVehicles = [
        { plate: 'ABC 1234', type: 'car', model: 'Toyota Vios', status: 'verified' },
        { plate: 'XYZ 5678', type: 'motorcycle', model: 'Honda Click 125', status: 'pending' }
      ];

      for (const veh of demoVehicles) {
        const existingVeh = await query('SELECT id FROM vehicles WHERE plate_number = $1', [veh.plate]);
        if (!existingVeh.rows.length) {
          await query(
            `INSERT INTO vehicles (user_id, plate_number, vehicle_type, model, verification_status)
             VALUES ($1, $2, $3, $4, $5)`,
            [demoUserId, veh.plate, veh.type, veh.model, veh.status]
          );
          console.log(`Seeded demo vehicle: ${veh.plate} (${veh.status})`);
        }
      }

      // 4. Seed Demo Reservation in PostgreSQL
      const userVeh = await query('SELECT id FROM vehicles WHERE user_id = $1 AND verification_status = $2 LIMIT 1', [demoUserId, 'verified']);
      const slot = await query("SELECT id FROM slots WHERE status = 'active' LIMIT 1");

      if (userVeh.rows.length && slot.rows.length) {
        const existingRes = await query('SELECT id FROM reservations WHERE user_id = $1 LIMIT 1', [demoUserId]);
        if (!existingRes.rows.length) {
          const now = new Date();
          const later = new Date(now.getTime() + 4 * 60 * 60 * 1000);
          await query(
            `INSERT INTO reservations (user_id, vehicle_id, slot_id, start_time, end_time, status)
             VALUES ($1, $2, $3, $4, $5, 'reserved')`,
            [demoUserId, userVeh.rows[0].id, slot.rows[0].id, now.toISOString(), later.toISOString()]
          );
          console.log('Seeded initial demo reservation for demo user.');
        }
      }
    }

    console.log('\nPostgreSQL seed completed successfully.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('Hint: PostgreSQL is not reachable at localhost:5432. Start the database container before running seed.');
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
