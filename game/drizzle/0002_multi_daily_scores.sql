ALTER TABLE ub_rooms ADD COLUMN day TEXT;
--> statement-breakpoint
ALTER TABLE ub_rooms ADD COLUMN launch_count INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE ub_members ADD COLUMN racer_hash TEXT;
--> statement-breakpoint
CREATE TABLE ub_daily_scores (
  day TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('trial','endless')),
  racer_hash TEXT NOT NULL, distance REAL NOT NULL, time REAL NOT NULL,
  PRIMARY KEY(day,mode,racer_hash)
);
--> statement-breakpoint
CREATE INDEX ub_daily_trial ON ub_daily_scores(day,mode,time ASC,distance DESC,racer_hash);
--> statement-breakpoint
CREATE INDEX ub_daily_endless ON ub_daily_scores(day,mode,distance DESC,time ASC,racer_hash);
