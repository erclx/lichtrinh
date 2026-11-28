-- Reverses migrations/0006_entry_done.sql. Run by hand with
-- `bunx wrangler d1 execute DB --local --file worker/db/rollbacks/0006_entry_done.sql`.
ALTER TABLE `entries` DROP COLUMN `done`;
DELETE FROM `d1_migrations` WHERE `name` = '0006_entry_done.sql';
