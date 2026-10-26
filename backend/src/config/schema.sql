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
    status VARCHAR(20) NOT NULL DEFAULT 'reserved', -- 'reserved' | 'occupied' | 'completed' | 'expired' | 'cancelled'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reservation_times CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_reservations_user ON reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_slot ON reservations(slot_id);

-- ============================================================
-- Sample seed data (runs only if no zones exist yet)
-- ============================================================
DO $$ 
DECLARE
  v_zone_a INT;
  v_zone_b INT;
  v_zone_c INT;
  v_zone_d INT;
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

    -- Zones
    INSERT INTO zones (name, location, vehicle_type, capacity)
    VALUES ('Zone A - CEA Building', 'North Campus, beside CEA Building', 'car', 20)
    RETURNING id INTO v_zone_a;

    INSERT INTO zones (name, location, vehicle_type, capacity)
    VALUES ('Zone B - Student Activity Center', 'South Campus, near Gym', 'motorcycle', 40)
    RETURNING id INTO v_zone_b;

    INSERT INTO zones (name, location, vehicle_type, capacity)
    VALUES ('Zone C - Main Admin & Library', 'Central Oval, front of Admin Building', 'pwd', 10)
    RETURNING id INTO v_zone_c;

    INSERT INTO zones (name, location, vehicle_type, capacity)
    VALUES ('Zone D - Eco Trail Bike Rack', 'East Gate, near Sports Complex', 'bicycle', 30)
    RETURNING id INTO v_zone_d;

    -- Slots for Zone A
    INSERT INTO slots (zone_id, slot_code, status) VALUES
      (v_zone_a, 'A-01', 'active'),
      (v_zone_a, 'A-02', 'active'),
      (v_zone_a, 'A-03', 'active'),
      (v_zone_a, 'A-04', 'maintenance'),
      (v_zone_a, 'A-05', 'active'),
      (v_zone_a, 'A-06', 'disabled')
    ON CONFLICT (slot_code) DO NOTHING;

    -- Slots for Zone B
    INSERT INTO slots (zone_id, slot_code, status) VALUES
      (v_zone_b, 'B-01', 'active'),
      (v_zone_b, 'B-02', 'active'),
      (v_zone_b, 'B-03', 'active'),
      (v_zone_b, 'B-04', 'active')
    ON CONFLICT (slot_code) DO NOTHING;

    -- Slots for Zone C
    INSERT INTO slots (zone_id, slot_code, status) VALUES
      (v_zone_c, 'C-01', 'active'),
      (v_zone_c, 'C-02', 'active')
    ON CONFLICT (slot_code) DO NOTHING;

    -- Slots for Zone D
    INSERT INTO slots (zone_id, slot_code, status) VALUES
      (v_zone_d, 'D-01', 'active'),
      (v_zone_d, 'D-02', 'active')
    ON CONFLICT (slot_code) DO NOTHING;

  END IF;
END $$;
