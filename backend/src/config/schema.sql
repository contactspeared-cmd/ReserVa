-- ============================================================
-- ReserVa Database Schema
-- ============================================================

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user', -- 'user' | 'admin'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Add role column if upgrading an existing DB without role (safe to run repeatedly)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'role'
  ) THEN
    ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Sessions table for express-session (connect-pg-simple)
CREATE TABLE IF NOT EXISTS "session" (
    "sid" varchar NOT NULL COLLATE "default",
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL,
    CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
) WITH (OIDS=FALSE);

CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");

-- Files table for tracking local uploads
CREATE TABLE IF NOT EXISTS files (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) NOT NULL UNIQUE,
    original_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    uploaded_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_files_filename ON files(filename);

-- ============================================================
-- Vehicles table
-- ============================================================
CREATE TABLE IF NOT EXISTS vehicles (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plate_number VARCHAR(20) NOT NULL UNIQUE,
    vehicle_type VARCHAR(30) NOT NULL, -- 'car' | 'motorcycle' | 'bicycle' | 'pwd'
    model VARCHAR(100),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending' | 'verified' | 'rejected'
    rejection_reason TEXT,
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Add verification columns if upgrading existing DB
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'vehicles' AND column_name = 'verification_status'
  ) THEN
    ALTER TABLE vehicles ADD COLUMN verification_status VARCHAR(20) NOT NULL DEFAULT 'pending';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'vehicles' AND column_name = 'rejection_reason'
  ) THEN
    ALTER TABLE vehicles ADD COLUMN rejection_reason TEXT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'vehicles' AND column_name = 'reviewed_at'
  ) THEN
    ALTER TABLE vehicles ADD COLUMN reviewed_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_vehicles_user ON vehicles(user_id);

-- ============================================================
-- Zones table
-- ============================================================
CREATE TABLE IF NOT EXISTS zones (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    location VARCHAR(255) NOT NULL,
    vehicle_type VARCHAR(30) NOT NULL, -- 'car' | 'motorcycle' | 'bicycle' | 'pwd'
    capacity INT NOT NULL CHECK (capacity >= 1),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- Slots table
-- ============================================================
CREATE TABLE IF NOT EXISTS slots (
    id SERIAL PRIMARY KEY,
    zone_id INT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    slot_code VARCHAR(20) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'active', -- 'active' | 'maintenance' | 'disabled'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_slots_zone ON slots(zone_id);

-- ============================================================
-- Reservations table
-- ============================================================
CREATE TABLE IF NOT EXISTS reservations (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id INT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    slot_id INT NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    parking_duration_minutes INT NOT NULL DEFAULT 60,
    leeway_minutes INT NOT NULL DEFAULT 15,
    status VARCHAR(20) NOT NULL DEFAULT 'reserved', -- 'reserved' | 'occupied' | 'completed' | 'expired' | 'cancelled'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reservation_times CHECK (end_time > start_time)
);

-- Add parking_duration_minutes and leeway_minutes columns if upgrading existing DB
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reservations' AND column_name = 'parking_duration_minutes'
  ) THEN
    ALTER TABLE reservations ADD COLUMN parking_duration_minutes INT NOT NULL DEFAULT 60;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'reservations' AND column_name = 'leeway_minutes'
  ) THEN
    ALTER TABLE reservations ADD COLUMN leeway_minutes INT NOT NULL DEFAULT 15;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_slot ON reservations(slot_id);

-- ============================================================
-- Disputes / Appeals table
-- ============================================================
CREATE TABLE IF NOT EXISTS disputes (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL DEFAULT 'other', -- 'vehicle_rejection' | 'reservation_expired' | 'penalty' | 'other'
    reference_id INT,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending' | 'in_review' | 'resolved' | 'rejected'
    admin_response TEXT,
    resolved_by INT REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_disputes_user ON disputes(user_id);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status);

-- ============================================================
-- Sample seed data (runs only if no zones exist yet)
-- ============================================================
DO $$ 
DECLARE
  v_zone_a INT;
  v_zone_b INT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM zones LIMIT 1) THEN
    -- Sample admin user (password: admin1234)
    INSERT INTO users (name, email, password_hash, role)
    VALUES (
      'ReserVa Admin',
      'admin@reserva.edu.ph',
      '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
      'admin'
    ) ON CONFLICT (email) DO NOTHING;

    -- Zones: Campus A and Campus B (100 slots capacity each, 4-wheel / car)
    INSERT INTO zones (name, location, vehicle_type, capacity)
    VALUES ('Campus A', 'Main Campus A Grounds', 'car', 100)
    RETURNING id INTO v_zone_a;

    INSERT INTO zones (name, location, vehicle_type, capacity)
    VALUES ('Campus B', 'Campus B Grounds', 'car', 100)
    RETURNING id INTO v_zone_b;

    -- 100 Slots for Campus A (A-001 to A-100)
    INSERT INTO slots (zone_id, slot_code, status)
    SELECT v_zone_a, 'A-' || LPAD(i::text, 3, '0'), 'active'
    FROM generate_series(1, 100) AS i
    ON CONFLICT (slot_code) DO NOTHING;

    -- 100 Slots for Campus B (B-001 to B-100)
    INSERT INTO slots (zone_id, slot_code, status)
    SELECT v_zone_b, 'B-' || LPAD(i::text, 3, '0'), 'active'
    FROM generate_series(1, 100) AS i
    ON CONFLICT (slot_code) DO NOTHING;

  END IF;
END $$;
