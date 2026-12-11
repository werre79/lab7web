CREATE TABLE IF NOT EXISTS items (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(100) NOT NULL CHECK (length(btrim(name)) > 0),
  description    VARCHAR(1000) NOT NULL DEFAULT '',
  photo_filename TEXT UNIQUE,
  photo_mime     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((photo_filename IS NULL) = (photo_mime IS NULL))
);
