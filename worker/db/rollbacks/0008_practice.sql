-- Reverses migrations/0008_practice.sql. Run by hand with
-- `bunx wrangler d1 execute DB --local --file worker/db/rollbacks/0008_practice.sql`.
-- A practice trip is one account's own, so its rows go before the column
-- that marks it, or they would read as shared trips afterwards.
DELETE FROM `chat_messages` WHERE `chat_id` IN (
  SELECT `id` FROM `chats` WHERE `trip_id` IN (
    SELECT `id` FROM `trips` WHERE `practice_owner` IS NOT NULL
  )
);
DELETE FROM `chats` WHERE `trip_id` IN (
  SELECT `id` FROM `trips` WHERE `practice_owner` IS NOT NULL
);
DELETE FROM `changes` WHERE `trip_id` IN (
  SELECT `id` FROM `trips` WHERE `practice_owner` IS NOT NULL
);
DELETE FROM `entries` WHERE `trip_id` IN (
  SELECT `id` FROM `trips` WHERE `practice_owner` IS NOT NULL
);
DELETE FROM `trips` WHERE `practice_owner` IS NOT NULL;
DROP INDEX `trips_practice_owner_idx`;
ALTER TABLE `trips` DROP COLUMN `practice_owner`;
ALTER TABLE `users` DROP COLUMN `tutorial_step`;
DELETE FROM `d1_migrations` WHERE `name` = '0008_practice.sql';
