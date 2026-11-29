ALTER TABLE `trips` ADD `practice_owner` text REFERENCES users(id);--> statement-breakpoint
CREATE UNIQUE INDEX `trips_practice_owner_idx` ON `trips` (`practice_owner`);--> statement-breakpoint
ALTER TABLE `users` ADD `tutorial_step` integer;