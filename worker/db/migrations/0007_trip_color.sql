ALTER TABLE `trips` ADD `color` text DEFAULT 'teal' NOT NULL;--> statement-breakpoint
-- Backfill: every trip already stored takes the six colors in turn, in start
-- order, so trips stored before this column stand apart.
UPDATE `trips` SET `color` = (
  SELECT CASE (`ranked`.`n` - 1) % 6
    WHEN 0 THEN 'teal'
    WHEN 1 THEN 'amber'
    WHEN 2 THEN 'plum'
    WHEN 3 THEN 'cobalt'
    WHEN 4 THEN 'rose'
    ELSE 'olive'
  END
  FROM (
    SELECT `id`, row_number() OVER (ORDER BY `starts_on`, `ends_on`, `id`) AS `n`
    FROM `trips`
  ) AS `ranked`
  WHERE `ranked`.`id` = `trips`.`id`
);
