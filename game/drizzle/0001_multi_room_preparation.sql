ALTER TABLE ub_rooms ADD COLUMN preparing_until INTEGER;
--> statement-breakpoint
ALTER TABLE ub_members ADD COLUMN ready INTEGER NOT NULL DEFAULT 0;
