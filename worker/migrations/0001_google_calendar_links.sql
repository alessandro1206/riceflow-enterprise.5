CREATE TABLE IF NOT EXISTS calendar_links (
  calendar_id TEXT NOT NULL,
  riceflow_id TEXT NOT NULL,
  google_event_id TEXT NOT NULL,
  linked_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (calendar_id, riceflow_id),
  UNIQUE (calendar_id, google_event_id)
);
