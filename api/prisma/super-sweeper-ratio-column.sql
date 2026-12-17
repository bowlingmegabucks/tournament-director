-- Fix the misspelled column `Tournaments.SuperSweperCashRatio` (legacy issue #101). Run this once on
-- each database (local, production) with any MariaDB client, together with the release that ships
-- it: the old API reads only the old name and the new API only the new one. Safe to run again: the
-- column is renamed only if the old name is there. We never run `prisma migrate` (D-30). Tests run
-- this exact file (src/test/superSweeperRatioSchema.ts).

ALTER TABLE `Tournaments`
  RENAME COLUMN IF EXISTS `SuperSweperCashRatio` TO `SuperSweeperCashRatio`;
