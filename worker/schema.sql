CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'operator',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS login_attempts (
  tracker_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS system_state (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  state_json TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS brand_settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  images_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  item_name TEXT NOT NULL,
  quantity REAL DEFAULT 0,
  minimum_threshold REAL DEFAULT 1000
);

CREATE TABLE IF NOT EXISTS production_book (
  id TEXT PRIMARY KEY,
  date TEXT,
  total_input_weight REAL DEFAULT 0,
  total_output_weight REAL DEFAULT 0,
  yield_percentage REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS journal (
  id TEXT PRIMARY KEY,
  date TEXT,
  description TEXT
);

CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT DEFAULT (datetime('now')),
  supplier_name TEXT,
  item_name TEXT,
  qty_kg REAL DEFAULT 0,
  price_per_kg REAL DEFAULT 0,
  dpp REAL DEFAULT 0,
  ppn REAL DEFAULT 0,
  total_amount REAL DEFAULT 0,
  payment_status TEXT DEFAULT 'DP',
  check_number TEXT DEFAULT '',
  due_date TEXT,
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT DEFAULT (datetime('now')),
  customer_name TEXT,
  brand_name TEXT,
  qty_zak INTEGER DEFAULT 0,
  kg_per_zak REAL DEFAULT 25,
  total_kg REAL DEFAULT 0,
  price_per_kg REAL DEFAULT 0,
  dpp REAL DEFAULT 0,
  ppn REAL DEFAULT 0,
  total_amount REAL DEFAULT 0,
  payment_status TEXT DEFAULT 'Piutang',
  check_number TEXT DEFAULT '',
  due_date TEXT,
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT DEFAULT (datetime('now')),
  category TEXT,
  description TEXT,
  payment_type TEXT DEFAULT 'Tunai',
  amount REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ai_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT DEFAULT (datetime('now')),
  action TEXT,
  details TEXT
);

CREATE TABLE IF NOT EXISTS calendar_links (
  calendar_id TEXT NOT NULL,
  riceflow_id TEXT NOT NULL,
  google_event_id TEXT NOT NULL,
  linked_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (calendar_id, riceflow_id),
  UNIQUE (calendar_id, google_event_id)
);

CREATE TABLE IF NOT EXISTS weighbridge_intake (
  id TEXT PRIMARY KEY NOT NULL,
  plate TEXT NOT NULL,
  gross REAL NOT NULL CHECK(gross>=0),
  tare REAL NOT NULL CHECK(tare>=0),
  net REAL NOT NULL CHECK(net>=0),
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS intake_received ON weighbridge_intake(received_at DESC);
