-- The audit record of every admin override (SWR-08): who, when, what changed, and why. One table for
-- all overrides. Run this once on each database (local, production) with any MariaDB client, before
-- the release that ships it. Safe to run again: the table is created only if it is missing. We never
-- run `prisma migrate` (D-314). No foreign keys: a record outlives the rows it names. Tests run this
-- exact file (src/test/adminOverrideSchema.ts).

DROP TABLE AdminOverrides;

CREATE TABLE IF NOT EXISTS `AdminOverrides` (
  `Id`             CHAR(36)     NOT NULL,
  `CreatedAtUtc`   DATETIME(3)  NOT NULL,
  -- A user id (`user`.`id`).
  `ActorId`        VARCHAR(36)  NOT NULL,
  -- Which override, such as `sweeperRefund`.
  `Action`         VARCHAR(40)  NOT NULL,
  `TournamentId`   CHAR(36)     NOT NULL,
  `RegistrationId` CHAR(36)     NULL,
  -- The `Id` of a row in `Squads` (a squad or a sweeper).
  `SquadId`        CHAR(36)     NULL,
  `Reason`         VARCHAR(500) NOT NULL,
  -- JSON: ids, flags, and amounts only. Never a name or contact detail.
  `BeforeState`    TEXT         NOT NULL,
  `AfterState`     TEXT         NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_AdminOverrides_Tournament` (`TournamentId`, `CreatedAtUtc`)
);
