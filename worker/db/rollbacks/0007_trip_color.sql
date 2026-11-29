-- Reverses migrations/0007_trip_color.sql. Run by hand with
-- `bunx wrangler d1 execute DB --local --file worker/db/rollbacks/0007_trip_color.sql`.
ALTER TABLE `trips` DROP COLUMN `color`;
DELETE FROM `d1_migrations` WHERE `name` = '0007_trip_color.sql';
