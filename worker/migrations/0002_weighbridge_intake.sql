CREATE TABLE IF NOT EXISTS weighbridge_intake (
  id TEXT PRIMARY KEY NOT NULL,
  plate TEXT NOT NULL,
  gross REAL NOT NULL CHECK(gross>=0),
  tare REAL NOT NULL CHECK(tare>=0),
  net REAL NOT NULL CHECK(net>=0),
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS intake_received ON weighbridge_intake(received_at DESC);
