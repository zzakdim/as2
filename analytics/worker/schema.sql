-- In-house game analytics: one row per gameplay event. Anonymous by design:
-- `user` is a SHA-256 of a random per-install ID (never a name, email, ad ID or IP),
-- and the Worker stores no IP address or location.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  app TEXT NOT NULL,          -- game slug, e.g. pupblast
  day TEXT NOT NULL,          -- UTC day of the event, YYYY-MM-DD
  ts INTEGER NOT NULL,        -- event time, ms since epoch (client clock, clamped)
  received INTEGER NOT NULL,  -- server time, ms
  user TEXT NOT NULL,         -- anonymous install hash
  session TEXT,               -- random per-session ID
  type TEXT NOT NULL,         -- event name, e.g. level_win
  version TEXT,
  platform TEXT,              -- iOS, iPadOS, Android, Web
  os TEXT,                    -- OS version
  model TEXT,                 -- hardware model, e.g. iPhone15,2
  lang TEXT,                  -- language code
  region TEXT,                -- region from the phone's settings (not from the IP)
  first_day TEXT,             -- the install's first day, for retention cohorts
  value REAL,                 -- optional number (coins, score, seconds…)
  test INTEGER NOT NULL DEFAULT 0, -- 1 = debug build / browser preview
  props TEXT                  -- JSON object of the event's own fields
);
-- Two indexes only: each one adds a row write per event on D1's free tier.
CREATE INDEX IF NOT EXISTS events_app_day ON events (app, day, type);
CREATE INDEX IF NOT EXISTS events_app_user ON events (app, user, day);
