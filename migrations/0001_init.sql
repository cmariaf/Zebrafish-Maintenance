-- Initial schema for Zebrafish Maintenance.
-- Dates that have no time of day (birth, breeding) use the DATE type.

CREATE TABLE users (
  id                    serial PRIMARY KEY,
  username              text NOT NULL,
  display_name          text NOT NULL,
  email                 text NOT NULL,
  password_hash         text NOT NULL,
  role                  text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  status                text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'disabled')),
  must_change_password  boolean NOT NULL DEFAULT false,
  notify_reminders      boolean NOT NULL DEFAULT true,
  notify_dms            boolean NOT NULL DEFAULT true,
  notify_chat           boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_username_key ON users (lower(username));
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

CREATE TABLE sessions (
  id          text PRIMARY KEY,               -- SHA-256 of the cookie token, never the token itself
  user_id     integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE auth_attempts (
  id          bigserial PRIMARY KEY,
  key         text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_key_idx ON auth_attempts (key, created_at);

CREATE TABLE settings (
  id                     integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  lab_name               text NOT NULL DEFAULT 'Zebrafish Facility',
  timezone               text NOT NULL DEFAULT 'UTC',
  breed_interval_months  integer NOT NULL DEFAULT 1  CHECK (breed_interval_months BETWEEN 1 AND 24),
  sac_age_months         integer NOT NULL DEFAULT 18 CHECK (sac_age_months BETWEEN 1 AND 120),
  fry_move_months        integer NOT NULL DEFAULT 3  CHECK (fry_move_months BETWEEN 1 AND 24),
  due_soon_days          integer NOT NULL DEFAULT 7  CHECK (due_soon_days BETWEEN 0 AND 60)
);
INSERT INTO settings DEFAULT VALUES;

CREATE TABLE fish_lines (
  id           serial PRIMARY KEY,
  name         text NOT NULL,
  description  text NOT NULL DEFAULT '',
  color        text NOT NULL DEFAULT '#0891b2',
  archived     boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX fish_lines_name_key ON fish_lines (lower(name));

CREATE TABLE tanks (
  id                serial PRIMARY KEY,
  line_id           integer NOT NULL REFERENCES fish_lines (id) ON DELETE RESTRICT,
  label             text NOT NULL DEFAULT '',
  stage             text NOT NULL DEFAULT 'adult' CHECK (stage IN ('adult', 'fry')),
  birth_date        date NOT NULL,
  status            text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sacrificed', 'retired')),
  parent_tank_id    integer REFERENCES tanks (id) ON DELETE SET NULL,
  notes             text NOT NULL DEFAULT '',
  moved_to_adult_on date,
  ended_on          date,
  created_by        integer REFERENCES users (id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tanks_line_idx ON tanks (line_id);
CREATE INDEX tanks_status_idx ON tanks (status);

CREATE TABLE breeding_events (
  id          serial PRIMARY KEY,
  tank_id     integer NOT NULL REFERENCES tanks (id) ON DELETE CASCADE,
  user_id     integer REFERENCES users (id) ON DELETE SET NULL,
  bred_on     date NOT NULL,
  outcome     text CHECK (outcome IN ('yes', 'few', 'no')),   -- NULL = not recorded (e.g. imported)
  notes       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX breeding_events_tank_idx ON breeding_events (tank_id, bred_on DESC, id DESC);

CREATE TABLE observations (
  id               serial PRIMARY KEY,
  user_id          integer REFERENCES users (id) ON DELETE SET NULL,
  category         text NOT NULL CHECK (category IN ('tank_cleanliness', 'hose_cleanliness', 'equipment', 'area_dirty', 'water_quality', 'fish_health', 'other')),
  severity         text NOT NULL DEFAULT 'normal' CHECK (severity IN ('info', 'normal', 'urgent')),
  body             text NOT NULL,
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by      integer REFERENCES users (id) ON DELETE SET NULL,
  resolved_at      timestamptz,
  resolution_note  text NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX observations_status_idx ON observations (status, created_at DESC);

CREATE TABLE chat_messages (
  id          serial PRIMARY KEY,
  user_id     integer REFERENCES users (id) ON DELETE SET NULL,
  parent_id   integer REFERENCES chat_messages (id) ON DELETE CASCADE,
  body        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);
CREATE INDEX chat_messages_parent_idx ON chat_messages (parent_id, id);

CREATE TABLE direct_messages (
  id            serial PRIMARY KEY,
  sender_id     integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  recipient_id  integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  body          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  read_at       timestamptz,
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX direct_messages_recipient_idx ON direct_messages (recipient_id, read_at);
CREATE INDEX direct_messages_pair_idx ON direct_messages (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), id);

CREATE TABLE push_subscriptions (
  id          serial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  endpoint    text NOT NULL UNIQUE,
  p256dh      text NOT NULL,
  auth        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);
