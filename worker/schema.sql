-- Sticky Notes table
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL,
  body TEXT NOT NULL,
  drawing TEXT DEFAULT '',
  note_color TEXT DEFAULT '',
  visitor_hash TEXT NOT NULL,
  pos_x REAL NOT NULL,
  pos_y REAL NOT NULL,
  rot0 INTEGER NOT NULL,
  rot1 INTEGER NOT NULL,
  dur INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Single-row owner credential table (PBKDF2-SHA256 salted hashes)
CREATE TABLE IF NOT EXISTS admin_auth (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Single-use 10-minute Gmail OTP codes for password & PIN reset
CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed Ivan's single welcome note (id = 1)
INSERT OR IGNORE INTO notes (id, author, body, visitor_hash, pos_x, pos_y, rot0, rot1, dur)
VALUES (1, 'Ivan', 'Leave a note — it floats in the background.', 'owner-seed', 26, 20, -4, 2, 11);
