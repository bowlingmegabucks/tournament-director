# Requirements

What the new app does, feature by feature. These files replace [docs/migration/](../migration/README.md) as we build: once a legacy rule is built, its lasting record lives here.

The `/migrate-feature` skill writes these files. Edit them by hand when a requirement changes, and update the tests with it.

## Rules

- **Keep the legacy rule ID** (`TRN-01`), so tests, commits, and PRs stay traceable. A new rule with no legacy twin gets the feature prefix and the next free number, marked "new".
- **Describe the new app**, not legacy. Fold in the decisions; do not make readers chase them.
- **Name every difference from legacy** and cite the decision (`D-13`) in `docs/migration/decisions-and-questions.md`.
- **Link the tests** that prove each rule.

## File format

```markdown
# <Feature>

Built on branch `migrate-<feature>`. Migration source: [docs/migration/<feature>.md](../migration/<feature>.md).

## Fields

| Field | Type | Required | Notes |
| ----- | ---- | -------- | ----- |

## Rules

| ID     | Requirement                                         | Differs from legacy             | Tests                                         |
| ------ | --------------------------------------------------- | ------------------------------- | --------------------------------------------- |
| TRN-01 | Name is required. Message: "Name is required"       |                                 | `api/src/features/tournaments/routes.test.ts` |
| TRN-09 | Super sweeper cash ratio must be at least 1 on save | Yes: legacy has no check (D-13) | ...                                           |

## API

Routes, shapes, status codes.

## Screens

What the user sees and can do.
```

## Index

| Feature                                                                 | File                                             |
| ----------------------------------------------------------------------- | ------------------------------------------------ |
| Tournaments (create, edit, delete, complete, list, Home card, overview) | [tournaments.md](tournaments.md)                 |
| Divisions (list, create, edit, delete)                                  | [divisions.md](divisions.md)                     |
| Squads and sweepers (lists, add, edit, delete, and complete)            | [squads-and-sweepers.md](squads-and-sweepers.md) |
| Registrations (list)                                                    | [registrations.md](registrations.md)             |
| Registration API (create, append, get, OpenAPI)                         | [registration-api.md](registration-api.md)       |
| Add registration (desk: search, three steps, fees)                      | [add-registration.md](add-registration.md)       |
| Edit registration (desk: squads, division, average, move, remove)       | [edit-registration.md](edit-registration.md)     |
| Delete registration (desk: dialog, refund view, payment warning)        | [delete-registration.md](delete-registration.md) |
| Average verification (Averages page, verify and adjust, marker)         | [averages.md](averages.md)                       |
| No-shows after a squad is complete (move, refund, forced advancer)      | [no-shows.md](no-shows.md)                       |
| Refund a sweeper entry and keep the super sweeper                       | [sweeper-refunds.md](sweeper-refunds.md)         |
| Reports tab (bowlers and entries by age, print, Excel)                  | [reports.md](reports.md)                         |
| Lane assignments (page, drag, portal, lanes out of play)                | [lane-assignments.md](lane-assignments.md)       |
| Recap sheets (preview, print, the cross, QR code)                       | [recap-sheets.md](recap-sheets.md)               |
| Scores (view)                                                           | [scores.md](scores.md)                           |
| Score entry (game board, pair sheet, stored skip, live)                 | [score-entry.md](score-entry.md)                 |
| Results (squad and sweeper, live ranking, TV page, DNF flag)            | [results.md](results.md)                         |
| Results (at-large, seeding, super sweeper)                              | [finals-results.md](finals-results.md)           |
| Encryption (SSN format, key setting, log redaction, key check)          | [encryption.md](encryption.md)                   |
| Payouts (per event, entry sheet, full list, amounts in results)         | [payouts.md](payouts.md)                         |
| SMART scholarship (youth bowlers)                                       | [smart-scholarship.md](smart-scholarship.md)     |
| Navigation and layout                                                   | [navigation.md](navigation.md)                   |
| API route access                                                        | [api-access.md](api-access.md)                   |
| Sign-in (web)                                                           | [sign-in.md](sign-in.md)                         |
