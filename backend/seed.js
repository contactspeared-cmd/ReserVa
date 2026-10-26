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
  console.log('Starting idempotent demo accounts seeding...');
  try {
    // Ensure table exists
    await initDb();

    for (const acc of DEMO_ACCOUNTS) {
      const normalizedEmail = acc.email.toLowerCase().trim();
      const passwordHash = await bcrypt.hash(acc.password, 10);

      // Check if user exists
      const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);

      if (existing.rows && existing.rows.length > 0) {
        await query(
          `UPDATE users
           SET name = $1, password_hash = $2, role = $3, updated_at = CURRENT_TIMESTAMP
           WHERE email = $4`,
          [acc.name, passwordHash, acc.role, normalizedEmail]
        );
        console.log(`Updated existing demo account: [${acc.role}] ${acc.email}`);
      } else {
        await query(
          `INSERT INTO users (name, email, password_hash, role)
           VALUES ($1, $2, $3, $4)`,
          [acc.name, normalizedEmail, passwordHash, acc.role]
        );
        console.log(`Inserted new demo account: [${acc.role}] ${acc.email}`);
      }
    }

    console.log('\nSeed completed successfully.');
    console.log('Note: These are development-only demo accounts. Please change or remove them before any real deployment.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('Hint: PostgreSQL is not reachable at localhost:5432. Start the database before running seed.');
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
