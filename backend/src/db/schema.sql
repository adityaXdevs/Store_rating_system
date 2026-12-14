-- Store Rating Management System: PostgreSQL schema
-- Safe to run multiple times (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  name           VARCHAR(60)  NOT NULL CHECK (char_length(name) BETWEEN 20 AND 60),
  email          VARCHAR(255) NOT NULL UNIQUE,
  address        VARCHAR(400) NOT NULL CHECK (char_length(address) <= 400),
  password_hash  VARCHAR(255) NOT NULL,
  role           VARCHAR(10)  NOT NULL CHECK (role IN ('admin', 'user', 'owner')),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stores (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(60)  NOT NULL CHECK (char_length(name) BETWEEN 20 AND 60),
  email       VARCHAR(255) NOT NULL UNIQUE,
  address     VARCHAR(400) NOT NULL CHECK (char_length(address) <= 400),
  -- One owner manages at most one store. Deleting the owner keeps the store.
  owner_id    INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ratings (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER  NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  store_id    INTEGER  NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- A user has exactly one rating per store; resubmitting updates it.
  CONSTRAINT uq_ratings_user_store UNIQUE (user_id, store_id)
);

CREATE INDEX IF NOT EXISTS idx_ratings_store_id ON ratings (store_id);
