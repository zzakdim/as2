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

-- Private rankings ("You're in the top 12% of players!"): each install's best score per board, so a game
-- can tell a player where they stand without ever showing anyone else's name or score.
-- `user` is the same anonymous install hash as above. One row per install and board, kept at its best.
CREATE TABLE IF NOT EXISTS scores (
  app TEXT NOT NULL,          -- game slug
  board TEXT NOT NULL,        -- e.g. daily:2026-12-16 (one Daily Patch) or levels (levels cleared)
  user TEXT NOT NULL,         -- anonymous install hash
  score REAL NOT NULL,        -- the install's best (lower or higher is better per board, see src/rank.js)
  day TEXT NOT NULL,          -- UTC day of the last update, for clean-up
  test INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (app, board, test, user)  -- test and real scores never mix
);
CREATE INDEX IF NOT EXISTS scores_rank ON scores (app, board, test, score);

-- Invite codes ("use my code, we both get the Snowy Mole"). One short random code per install; a new player can
-- redeem one code, once. Only anonymous install hashes, never who invited whom by name.
CREATE TABLE IF NOT EXISTS invite_codes (
  app TEXT NOT NULL,
  code TEXT NOT NULL,         -- 6 characters, no look-alikes (no 0/O, 1/I/L)
  user TEXT NOT NULL,         -- the inviter's anonymous install hash
  day TEXT NOT NULL,
  PRIMARY KEY (app, code),
  UNIQUE (app, user)
);
CREATE TABLE IF NOT EXISTS invite_redeems (
  app TEXT NOT NULL,
  user TEXT NOT NULL,         -- the new player's anonymous install hash
  code TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (app, user)
);
CREATE INDEX IF NOT EXISTS invite_redeems_code ON invite_redeems (app, code);

-- Castles in bottles (Age of Crab): one castle per install, from its best run, handed to other players as a bot opponent.
CREATE TABLE IF NOT EXISTS bottles (
  app TEXT NOT NULL,
  user TEXT NOT NULL,         -- a random ID made for this alone, not the one used for events
  test INTEGER NOT NULL DEFAULT 0,
  code TEXT NOT NULL,         -- the castle as text, see src/bottle.js
  levels INTEGER NOT NULL,
  day TEXT NOT NULL,          -- UTC day it was last sent, for clean-up
  PRIMARY KEY (app, test, user)
);
CREATE INDEX IF NOT EXISTS bottles_new ON bottles (app, test, day);
