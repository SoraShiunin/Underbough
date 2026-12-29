CREATE TABLE ub_rooms (
 id TEXT PRIMARY KEY, code TEXT UNIQUE, mode TEXT NOT NULL CHECK(mode IN ('endless','trial')),
 seed INTEGER NOT NULL, host_id TEXT NOT NULL, starts_at INTEGER,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE ub_members (
 room_id TEXT NOT NULL REFERENCES ub_rooms(id) ON DELETE CASCADE,
 id TEXT NOT NULL, secret TEXT NOT NULL, joined_at INTEGER NOT NULL, seen_at INTEGER NOT NULL,
 x REAL NOT NULL DEFAULT 0, z REAL NOT NULL DEFAULT 0, distance REAL NOT NULL DEFAULT 0,
 speed REAL NOT NULL DEFAULT 0, depth INTEGER NOT NULL DEFAULT 0, route_key INTEGER NOT NULL DEFAULT 0,
 finished INTEGER NOT NULL DEFAULT 0, time REAL NOT NULL DEFAULT 0, seq INTEGER NOT NULL DEFAULT -1,
 PRIMARY KEY (room_id,id), UNIQUE(room_id,secret)
);
--> statement-breakpoint
CREATE INDEX ub_rooms_expiry ON ub_rooms(expires_at);

