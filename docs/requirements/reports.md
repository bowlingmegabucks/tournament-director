# Reports

Built on branch `goLivePrep`. New feature with no legacy twin, so every rule has the prefix `AGE` and is marked "new". Decision: D-319 in [decisions-and-questions.md](../migration/decisions-and-questions.md).

The people who run a tournament ask for counts. The **Reports** tab holds them. The first report counts bowlers and entries by age. Later reports join the same tab.

Any signed-in user opens the tab, with any role or none. The API key cannot reach it.

## What the user does

1. Opens **Reports** in the tournament menu (`/tournaments/{id}/reports`).
2. Reads the table: one line per age, then a total.
3. Presses **Print**, or **Download Excel file**.

## The same numbers in SQL

The first version of this report was a query for MySQL Workbench. It counts `COUNT(DISTINCT r.BowlerId)` for bowlers and distinct `(RegistrationId, SquadId)` pairs for entries, split by `Squads.SquadType` (0 squad, 1 sweeper), with age from `TIMESTAMPDIFF(YEAR, b.DateOfBirth, t.Start)`. The API does the same in code.

## Rules

| ID     | Requirement                                                                                                                                          | Differs from legacy | Tests                                                                   |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------- |
| AGE-01 | The report counts every registration in the tournament's divisions: bowlers, squad entries, and sweeper entries, for each age. New.                  |                     | `api/src/features/reports/prismaStore.db.test.ts`, `routes.test.ts`     |
| AGE-02 | Age is whole years on the tournament's start date, one less before the birthday (the rule of BWL-09). New.                                           |                     | `api/src/features/reports/ageBreakdown.test.ts`                         |
| AGE-03 | A bowler counts once in **Bowlers** however many registrations or squads they hold. Each squad or sweeper entry counts once in its own column. New.  |                     | `ageBreakdown.test.ts`, `prismaStore.db.test.ts`                        |
| AGE-04 | The table ends with a total line. New.                                                                                                               |                     | `ageBreakdown.test.ts`, `web/src/features/reports/ReportsPage.test.tsx` |
| AGE-05 | Lines run youngest first. Bowlers with no birth date form one last line, "No birth date". New.                                                       |                     | `ageBreakdown.test.ts`, `sheetRows.test.ts`                             |
| AGE-06 | Any signed-in user may read the report, even with no role. A signed-out visitor goes to sign in; the API answers 401, and 403 to the API key. New.   |                     | `routes.test.ts`, `ReportsPage.test.tsx`, `TournamentLayout.test.tsx`   |
| AGE-07 | **Print** prints the table alone: no menus, no buttons. New.                                                                                         |                     | `ReportsPage.test.tsx` (the button); print styles checked by eye        |
| AGE-08 | **Download Excel file** makes an `.xlsx` in the browser: title, the date ages count on, the table, and the total. The API sends no spreadsheet. New. |                     | `web/src/features/reports/sheetRows.test.ts`, `ReportsPage.test.tsx`    |
| AGE-09 | The answer holds counts only: no name, no id, no date of birth leaves the API. New.                                                                  |                     | `routes.test.ts`                                                        |

## Routes

| Method and path                        | Access     | Answer                                                                                                     |
| -------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------- |
| `GET /v1/tournaments/{id}/reports/age` | `signedIn` | `{ asOf, rows: [{ age, bowlers, squadEntries, sweeperEntries }], total }`; `404` for an unknown tournament |

Web only (D-09).
