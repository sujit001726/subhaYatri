-- SubhaYatri database schema.
-- Money is stored as integer paisa (Rs 1 = 100 paisa) to avoid rounding errors.
-- Status columns use CHECK constraints so only known states can be saved.

-- ---------- People ----------
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  -- 'business' is any company (trekking agency, tour operator, hotel or all three)
  role          TEXT NOT NULL CHECK (role IN ('traveller', 'business', 'guide', 'admin')),
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone         TEXT,
  country       TEXT,
  -- partners start as 'pending' until an admin approves them
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended', 'rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE companies (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  registration_no TEXT NOT NULL,
  pan_no          TEXT,
  address         TEXT,
  logo            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Which services a company runs. Each one is approved separately by an admin
-- and unlocks its dashboard module: trekking (treks + guides), tours (packages), hotel (properties + rooms).
CREATE TABLE company_services (
  company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  service      TEXT NOT NULL CHECK (service IN ('trekking', 'tours', 'hotel')),
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by  INTEGER REFERENCES users(id),
  reviewed_at  TIMESTAMPTZ,
  note         TEXT,
  PRIMARY KEY (company_id, service)
);

CREATE TABLE guides (
  id                  SERIAL PRIMARY KEY,
  user_id             INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_id          INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  licence_no          TEXT UNIQUE,
  licence_expiry      DATE,
  licence_image_path  TEXT,
  ocr_text            TEXT,
  languages           TEXT[] NOT NULL DEFAULT '{}',
  experience_years    INTEGER NOT NULL DEFAULT 0,
  bio                 TEXT,
  verification_status TEXT NOT NULL DEFAULT 'not_submitted'
                      CHECK (verification_status IN ('not_submitted', 'pending', 'approved', 'rejected', 'expired')),
  verified_by         INTEGER REFERENCES users(id),
  verified_at         TIMESTAMPTZ,
  rejection_reason    TEXT
);

-- ---------- Catalogue ----------
CREATE TABLE permits (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL UNIQUE,
  fee_foreigner_npr INTEGER,
  fee_saarc_npr    INTEGER,
  fee_npr_per_day  INTEGER,          -- restricted-area permits charged per day
  notes            TEXT
);

CREATE TABLE treks (
  id              SERIAL PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  region          TEXT NOT NULL,
  days            INTEGER NOT NULL CHECK (days > 0),
  max_altitude_m  INTEGER NOT NULL,
  level           TEXT NOT NULL CHECK (level IN ('Easy', 'Moderate', 'Challenging')),
  base_price_paisa BIGINT NOT NULL CHECK (base_price_paisa >= 0),
  requires_guide  BOOLEAN NOT NULL DEFAULT true,
  tags            TEXT[] NOT NULL DEFAULT '{}',
  latitude        NUMERIC(8, 5),
  longitude       NUMERIC(8, 5),
  image           TEXT,
  description     TEXT
);

CREATE TABLE trek_days (
  id               SERIAL PRIMARY KEY,
  trek_id          INTEGER NOT NULL REFERENCES treks(id) ON DELETE CASCADE,
  day_no           INTEGER NOT NULL,
  place            TEXT NOT NULL,
  sleep_altitude_m INTEGER NOT NULL,
  latitude         NUMERIC(8, 5),
  longitude        NUMERIC(8, 5),
  description      TEXT,
  UNIQUE (trek_id, day_no)
);

CREATE TABLE trek_permits (
  trek_id   INTEGER NOT NULL REFERENCES treks(id) ON DELETE CASCADE,
  permit_id INTEGER NOT NULL REFERENCES permits(id) ON DELETE CASCADE,
  PRIMARY KEY (trek_id, permit_id)
);

-- Treks a trekking company offers, at its own price
CREATE TABLE company_treks (
  id             SERIAL PRIMARY KEY,
  company_id     INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  trek_id        INTEGER NOT NULL REFERENCES treks(id) ON DELETE CASCADE,
  price_paisa    BIGINT NOT NULL CHECK (price_paisa >= 0),
  group_size_max INTEGER NOT NULL DEFAULT 12,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (company_id, trek_id)
);

CREATE TABLE packages (
  id            SERIAL PRIMARY KEY,
  company_id    INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL,
  days          INTEGER NOT NULL CHECK (days > 0),
  nights        INTEGER NOT NULL CHECK (nights >= 0),
  route         TEXT NOT NULL,
  includes      TEXT[] NOT NULL DEFAULT '{}',
  price_paisa   BIGINT NOT NULL CHECK (price_paisa >= 0),
  image         TEXT,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'archived')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hotels (
  id                    SERIAL PRIMARY KEY,
  company_id            INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  type                  TEXT NOT NULL,
  town                  TEXT NOT NULL,
  district              TEXT NOT NULL,
  altitude_m            INTEGER,
  features              TEXT[] NOT NULL DEFAULT '{}',
  price_per_night_paisa BIGINT NOT NULL CHECK (price_per_night_paisa >= 0),
  image                 TEXT,
  description           TEXT,
  status                TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'archived')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE rooms (
  id                    SERIAL PRIMARY KEY,
  hotel_id              INTEGER NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  capacity              INTEGER NOT NULL CHECK (capacity > 0),
  quantity              INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  price_per_night_paisa BIGINT NOT NULL CHECK (price_per_night_paisa >= 0),
  features              TEXT[] NOT NULL DEFAULT '{}',
  image                 TEXT,
  is_active             BOOLEAN NOT NULL DEFAULT true
);

-- ---------- Bookings and payments ----------
CREATE TABLE bookings (
  id               SERIAL PRIMARY KEY,
  booking_type     TEXT NOT NULL CHECK (booking_type IN ('trek', 'package', 'hotel')),
  traveller_id     INTEGER NOT NULL REFERENCES users(id),
  company_id       INTEGER REFERENCES companies(id),
  guide_id         INTEGER REFERENCES guides(id),
  trek_id          INTEGER REFERENCES treks(id),
  package_id       INTEGER REFERENCES packages(id),
  hotel_id         INTEGER REFERENCES hotels(id),
  room_id          INTEGER REFERENCES rooms(id),
  start_date       DATE NOT NULL,
  end_date         DATE NOT NULL,
  travellers_count INTEGER NOT NULL DEFAULT 1 CHECK (travellers_count > 0),
  total_paisa      BIGINT NOT NULL CHECK (total_paisa >= 0),
  advance_paisa    BIGINT NOT NULL CHECK (advance_paisa >= 0),
  status           TEXT NOT NULL DEFAULT 'requested'
                   CHECK (status IN ('requested', 'accepted', 'rejected', 'paid', 'in_progress', 'completed', 'cancelled')),
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

-- Payment state machine: initiated -> paid_held -> release_pending -> released
-- with refund and dispute branches. Only the payment service changes this column.
CREATE TABLE payments (
  id                     SERIAL PRIMARY KEY,
  booking_id             INTEGER NOT NULL REFERENCES bookings(id),
  pidx                   TEXT UNIQUE,
  amount_paisa           BIGINT NOT NULL CHECK (amount_paisa >= 1000),
  status                 TEXT NOT NULL DEFAULT 'initiated'
                         CHECK (status IN ('initiated', 'paid_held', 'release_pending', 'released',
                                           'refund_pending', 'refunded', 'disputed', 'expired', 'cancelled')),
  khalti_transaction_id  TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Append-only audit log of every payment status change
CREATE TABLE payment_events (
  id          SERIAL PRIMARY KEY,
  payment_id  INTEGER NOT NULL REFERENCES payments(id),
  from_status TEXT,
  to_status   TEXT NOT NULL,
  note        TEXT,
  actor_id    INTEGER REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payouts (
  id               SERIAL PRIMARY KEY,
  payment_id       INTEGER NOT NULL UNIQUE REFERENCES payments(id),
  payee_user_id    INTEGER NOT NULL REFERENCES users(id),
  amount_paisa     BIGINT NOT NULL,
  commission_paisa BIGINT NOT NULL DEFAULT 0,
  reference        TEXT,
  released_by      INTEGER REFERENCES users(id),
  released_at      TIMESTAMPTZ
);

-- One review per completed booking, so every rating is from a real trip
CREATE TABLE reviews (
  id          SERIAL PRIMARY KEY,
  booking_id  INTEGER NOT NULL UNIQUE REFERENCES bookings(id),
  author_id   INTEGER NOT NULL REFERENCES users(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('guide', 'company', 'hotel')),
  target_id   INTEGER NOT NULL,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Planning ----------
CREATE TABLE itineraries (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trek_id    INTEGER REFERENCES treks(id),
  request    JSONB NOT NULL,
  plan       JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Interactions used by the recommendation engine (views, saves, bookings)
CREATE TABLE interactions (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trek_id    INTEGER NOT NULL REFERENCES treks(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('view', 'save', 'book')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Chat ----------
CREATE TABLE conversations (
  id           SERIAL PRIMARY KEY,
  traveller_id INTEGER NOT NULL REFERENCES users(id),
  partner_id   INTEGER NOT NULL REFERENCES users(id),
  booking_id   INTEGER REFERENCES bookings(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (traveller_id, partner_id, booking_id)
);

CREATE TABLE messages (
  id              SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       INTEGER NOT NULL REFERENCES users(id),
  body            TEXT NOT NULL,
  language        TEXT,
  -- cached translations, for example {"en": "...", "zh": "..."}
  translations    JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Live tracking and safety ----------
CREATE TABLE checkins (
  id          SERIAL PRIMARY KEY,
  booking_id  INTEGER NOT NULL REFERENCES bookings(id),
  user_id     INTEGER NOT NULL REFERENCES users(id),
  latitude    NUMERIC(9, 6) NOT NULL,
  longitude   NUMERIC(9, 6) NOT NULL,
  altitude_m  INTEGER,
  note        TEXT,
  recorded_at TIMESTAMPTZ NOT NULL,          -- time on the phone (may be offline)
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sos_alerts (
  id          SERIAL PRIMARY KEY,
  booking_id  INTEGER REFERENCES bookings(id),
  user_id     INTEGER NOT NULL REFERENCES users(id),
  latitude    NUMERIC(9, 6),
  longitude   NUMERIC(9, 6),
  message     TEXT,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  resolved_by INTEGER REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- Shareable read-only link so family can follow a trek
CREATE TABLE tracking_links (
  token      TEXT PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT,
  link       TEXT,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Indexes ----------
-- Dashboards list a user's bookings and partners' incoming bookings
CREATE INDEX bookings_traveller_idx ON bookings (traveller_id, created_at DESC);
CREATE INDEX bookings_company_idx ON bookings (company_id, status);
CREATE INDEX bookings_guide_idx ON bookings (guide_id, status);
CREATE INDEX bookings_hotel_idx ON bookings (hotel_id, status);
-- Admin approval queues filter by status
CREATE INDEX users_status_idx ON users (role, status);
CREATE INDEX guides_verification_idx ON guides (verification_status);
CREATE INDEX packages_status_idx ON packages (status);
CREATE INDEX hotels_status_idx ON hotels (status, town);
-- Admin queue of service requests
CREATE INDEX company_services_status_idx ON company_services (status);
CREATE INDEX rooms_hotel_idx ON rooms (hotel_id);
-- Trust Score averages ratings per target
CREATE INDEX reviews_target_idx ON reviews (target_type, target_id);
-- Chat loads newest messages of one conversation
CREATE INDEX messages_conversation_idx ON messages (conversation_id, created_at);
-- Tracking map shows the latest check-ins of a booking
CREATE INDEX checkins_booking_idx ON checkins (booking_id, recorded_at DESC);
CREATE INDEX sos_status_idx ON sos_alerts (status, created_at DESC);
CREATE INDEX notifications_user_idx ON notifications (user_id, read_at);
CREATE INDEX interactions_user_idx ON interactions (user_id, trek_id);
CREATE INDEX payments_status_idx ON payments (status);
