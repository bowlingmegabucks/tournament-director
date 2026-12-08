# v1.0.0 requirements

1.0.0 means the new app can replace the WinForms Tournament Manager. This file lists what must be true to say that. Check items off as we finish them. Add items when we find them.

Feature-level work (ports of legacy rules) lives in [docs/migration/](migration/README.md) and [docs/requirements/](requirements/README.md). This file covers the release as a whole.

## Release path

| Version | Scope                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------ |
| 0.1.0   | Structure. Done.                                                                                 |
| 0.2.0   | Read-only views on the existing database. Public routes only.                                    |
| 0.3.0   | Sign-in and permission checks (Better Auth, D-98) and signed-in UI rules (D-102).                |
| 0.4.0   | Lock-down of public read routes, vendor routes (API key), cutover to `api.bowlingmegabucks.com`. |
| 0.5.0   | Commands begin: create, edit, and delete tournament.                                             |
| 0.6.0   | Division commands: create first, then edit and delete.                                           |
| 0.7.0   | Squad and sweeper commands: create squad, create sweeper, then edit, delete, and complete.       |
| Then    | Commands, one feature area per release.                                                          |
| 1.0.0   | Every item below is checked.                                                                     |

Version numbers follow content, not a countdown. 0.10.0 is fine.

## Feature parity

- [ ] Every legacy rule is `Done`, `Done, differs`, or `Dropped` with a decision ID (see the Status columns in `docs/migration/`).
- [ ] Every open question in [decisions-and-questions.md](migration/decisions-and-questions.md) is settled.
- [x] The desk can generate and print recap sheets for a squad or sweeper, with the cross (`RPT-05`, `LAN-12`; [recap-sheets.md](requirements/recap-sheets.md)).
- [x] Every printed recap sheet carries a QR code that opens the squad's or sweeper's Scores tab on a phone (`RPT-10`, D-225; [recap-sheets.md](requirements/recap-sheets.md)).
- [ ] Tournament commands (D-12, D-15, D-130; [tournaments.md](requirements/tournaments.md)):
  - [x] Create a tournament (`createTournament`, `TRN-19` to `TRN-22`).
  - [x] Edit a tournament, with free, confirmed, and refused fields by what depends on them (`editTournament`, `TRN-24` to `TRN-31`, D-127 to D-131).
  - [x] Complete a tournament: final, completes open squads and sweepers, freezes everything, typed-name dialog with the counts (`completeTournament`, `TRN-10`, `TRN-38` to `TRN-43`, D-130, D-256 to D-260).
  - [x] Delete a tournament: admin only, refused with scores or a real payment, confirmed with the typed name (`deleteTournament`, `TRN-32` to `TRN-37`, D-132 to D-137).
- [x] Division commands (D-12, D-15; [divisions.md](requirements/divisions.md)), 0.6.0:
  - [x] Create a division: the server numbers it, a name is unique in the tournament, a complete tournament refuses, a percent over 100 confirms (`createDivision`, `DIV-01` to `DIV-11`, `DIV-15`, D-138 to D-145).
  - [x] Edit a division, warning when registered bowlers may no longer fit (`editDivision`, `DIV-12`, D-146 to D-150).
  - [x] Delete a division: refused for a complete tournament or any registered bowler, the number gap closes (`deleteDivision`, `DIV-12`, D-151 to D-156).
  - [x] Change a registered bowler's division in the new app, so a director can empty a division before deleting it (`REG-15`, Q-37, D-156, D-205). Built with edit registration.
- [x] Squad and sweeper commands (D-12, D-15; [squads-and-sweepers.md](requirements/squads-and-sweepers.md)), 0.7.0:
  - [x] Create a squad: `squads.write`, max per pair 2 to 5, the date inside the tournament, blank fee and ratios use the tournament's, a complete tournament refuses (`createSquad`, `SQD-01` to `SQD-08`, D-167 to D-173).
  - [x] Create a sweeper, with a bonus-pins box per division: `squads.write`, own fee, games, and cash ratio, pins blank or 0 to 99, one transaction (`createSweeper`, `SQD-10` to `SQD-13`, D-174 to D-178). Q-11 (pin presets) stays open.
  - [x] Edit a squad or sweeper, with free, confirmed, and refused fields by what depends on them in that session, a stranded-lane check, and bonus-pin edits (`editSquad`, `SQD-23` to `SQD-30`, D-180 to D-185).
  - [x] Delete a squad or sweeper: `squads.write`, refused for a complete tournament or session, any entered bowler, or any saved score, one serializable transaction (`deleteSquad`, `SQD-14`, D-186 to D-189).
  - [x] Complete a squad or sweeper: `squads.write`, a dialog that counts the no-show zeros, one serializable transaction, a repeat refused (`completeSquad`, `SQD-15` to `SQD-18`, D-190 to D-195). Score save and lane move refuse a complete session when those routes are built (`SCR-14`, D-10).
- [x] Add a registration at the desk: bowler search, a stored or new bowler, three steps with a fee table, append for a registered bowler, from the Registrations page or a lane page (`createRegistration`, `REG-01` to `REG-08`, `REG-10` to `REG-14`, `REG-22`, `BWL-14`, `BWL-15`, D-157 to D-166; [add-registration.md](requirements/add-registration.md)).
- [x] Edit a registration at the desk: add or drop a squad or sweeper, switch squads, move the division, change the average, turn super sweeper on or off, correct the bowler; Move and Remove from a lane page; a stale-save guard and a collect, refund, and net Review (`editRegistration`, `REG-15` to `REG-18`, `REG-20`, `REG-21`, `REG-25`, `BWL-16`, `BWL-18`, D-197 to D-207; [edit-registration.md](requirements/edit-registration.md)).
- [x] Delete a registration at the desk: a dialog with the fees and recorded payments, a warning and a tick for a real payment, refused with scores or on a complete tournament; every delete trigger is now a red outline button apart from routine actions, with a Danger zone on edit pages (`deleteRegistration`, `REG-19`, `REG-25`, D-208 to D-215; [delete-registration.md](requirements/delete-registration.md)).
- [x] Score entry for a phone or a tablet: a game board and a pair sheet, one score at a time, earlier empty games saved as 0, the server refusing a complete session, a skip stored for each squad or sweeper, and a stream that updates every viewer (`scores`, `SCR-01` to `SCR-06`, `SCR-14`, `SCR-15`, `SCR-19` to `SCR-23`, D-228 to D-238; [score-entry.md](requirements/score-entry.md)). Lanes that break down mid-squad are out of scope (D-236).
- [x] Payouts: what each squad, sweeper, the super sweeper, and the finals paid each bowler, the payees inferred from the results and the amounts typed, a note for anyone else, an entry sheet with "Same amount for all", gates (a session or all sessions complete) and a lock once the tournament completes, a paid flag, a full list with totals per bowler, the amount shown in the public results and on the TV, and two lines in the Complete dialog (`payout`, `PAY-01` to `PAY-21`, D-267 to D-285; [payouts.md](requirements/payouts.md)). The 1099 report itself comes after (Q-22, D-282).

## Data and cutover

- [ ] The API reads and writes the existing database; the schema matches [database.md](migration/database.md).
- [ ] Compare app output with WinForms output on real tournament data (results, rankings, reports). Still open: squad, sweeper, at-large, seeding, and super sweeper results are built but not yet compared on real data.
- [ ] Legacy sunset date set and a freeze date for the old app.
- [ ] Rollback plan written.
- [ ] Rename the misspelled `SuperSweeperCashRatio` column (legacy issue #101) after WinForms is off, and remove the mapping workaround in the API.
- [ ] One real tournament run end to end on the new app.
- [x] Remove the Check API button from Home once the API reads the production database (D-29).
- [ ] Deep links such as `/tournaments/abc` load on the GreenGeeks host (`.htaccess` rewrite, `base: '/'`). Check after the first deploy; the fallback is a hash router. See [deployment.md](deployment.md).

## Legacy issues

Review each open issue in [bowlingmegabucks/tournament-manager](https://github.com/bowlingmegabucks/tournament-manager/issues). For each, decide: bring it over (open an issue here or record a decision in [decisions-and-questions.md](migration/decisions-and-questions.md)), already handled by the rewrite, or drop. Open issues as of 2026-10-21:

- [ ] #130 Refactor presenter construction (service locator). WinForms only; likely moot.
- [x] #124 Seeding Score (question). Answered: each finalist seeds on their best single squad entry (RES-19, built in finals results)
- [x] #122 Handicap on Seeding Report. Built as an HDCP column that shows when someone in the division has a handicap (D-92)
- [ ] #113 Lane Assignment Sorting Options
- [ ] #112 Registration Timestamp (database change; likely 1.x)
- [ ] #101 Fix SuperSweeperCashRatio spelling on Tournament entity (bug; database change). **Rename the column right before the 1.0.0 release, once WinForms is sunset** (it needs the bad name). Until then the API maps the misspelled column to the correct name in code. The release checklist must include the rename.
- [ ] #97 Add/Update Unit Tests. Likely moot.
- [ ] #94 Update Squad/Sweeper Info
- [x] #92 DNF in Squad Result Report. Built as the "Did not finish" and "No show" sections (D-75). The owner is moving the issue to this repo
- [ ] #90 Sponsor Logos (database change; likely 1.x)
- [ ] #88 Duplicate Bowler Clean-Up
- [ ] #79 Running Totals on Squad Reports (question). Later: not part of the squad results slice
- [ ] #63 Lane Assignment (Changes) (bug)

Issues that need schema changes wait for a 1.x release, after WinForms is sunset. We do not read every issue body now; we check the relevant ones as we build each feature, and re-run `gh issue list` in the legacy repo before 1.0.0 for new ones.

## Security

- [x] Auth approach decided and the API built (0.3.0): Better Auth, database sessions in a cookie, roles and permissions, `GET /v1/me` (D-98 to D-103, `API-16` to `API-21`).
- [x] Web sign-in (`WEB-01` to `WEB-08`): `/login`, `useMe`, `<Can>`, the top bar, and the dev-only quick-login buttons with the production-build check (D-102, D-104).
- [ ] User management (stage 3, D-101, Q-34). Done on `registerUser`: the admin-only add-user page, the invite email, the set-password page, forgot password, and the admin users list with password reset (`USR-01` to `USR-18`). Left, planned in [user-management-followups.md](plans/user-management-followups.md) as 0.4.1 work:
  - [x] Disable, enable, and edit roles, with a last-admin guard and the acting admin in the logs (`userEdit`, `USR-19` to `USR-22`).
  - [x] Real-database tests, mutation tests for the user code, and shorter forgot-password and reset links (`userChecks`; `USR-03`, `USR-13`, `USR-16`).
  - [ ] Production setup: tables, first admin, mail settings, SPF and DKIM, first real send (`userGoLive`).
  - [x] Change my own password and my own name, on `/account` (`userSelfService`, `USR-23` to `USR-25`).
- [x] API key for the registration site: `API_KEY` in `x-api-key`, permission-based access labels, and `GET /v1/me` (stage 1, D-94 to D-97, `API-16`, `API-17`).
- [x] Every route declares its access; undeclared routes deny (`API-15`, D-27). Permission labels now work for users and the API key (`API-16`); the lock-down release (`API-22`) now uses them.
- [ ] Roles and permissions reviewed against [security.md](migration/security.md).
- [x] Personal data (bowler records) is behind auth. The scores view is the one exception: it shows names and scratch scores to everyone on purpose (D-70). Results and the finals pages show names and pin totals the same way (D-74, D-85).
- [x] Lock-down release done before any command route (D-52, D-105, `API-22`): every public read route and page reviewed. The registrations list, lane pages, and recap sheets are behind auth; the vendor tournament routes, divisions, squads, sweepers, scores, results, and finals stay public. Still to do in 0.4.0: the registration site's key routes (`API-05` to `API-08`, labeled `apiKey: true`) and the API subdomain.
- [x] Lane assignments page and its route are signed-in only (D-59, D-105): `lanes.read`, link and tab hidden when signed out.
- [x] Recap sheet routes (`.../squads/{sessionId}/recap-sheets` and the sweeper twin) and the "Recap sheets" button are signed-in only (D-66, D-105): `lanes.read`; the button sits on the lane page.
- [x] Registrations list (`GET /v1/tournaments/{id}/registrations` and its page) is signed-in only (D-46, D-105): `registrations.read`, sidebar link hidden when signed out.
- [x] Registration site routes, slice 1: `GET /`, `POST /v1/registrations` (create and append), `GET /v1/registrations/{id}`, and the OpenAPI document at `/openapi/v1.json` (`API-01`, `API-05`, `API-06`, D-105 to D-114). See [registration-api.md](requirements/registration-api.md).
- [x] Registration site routes, slice 2: `PATCH /v1/registrations/{id}` (`API-07`, D-04, D-10, D-110, D-115 to D-118). See [registration-api.md](requirements/registration-api.md).
- [x] Registration site routes, slice 3: `DELETE /v1/registrations/{id}` (`API-08`, `REG-19`). See [registration-api.md](requirements/registration-api.md).
- [x] Average verification (`AVG-01` to `AVG-19`, `VC-08`): the Averages page with Verify, Adjust, and Details, an average in use for handicap, the unverified chip on every results, scores, lanes, and registrations view, and a confirm before a session completes with unchecked averages. Plan: [average-verification.md](plans/average-verification.md).
- [ ] Send the registration site the change note: a missing gender is stored as Male (D-113), division or squad ids from another tournament and complete squads are a 400 (D-108), a repeated payment code returns 201 (D-109); a `PATCH` without a real payment cannot leave no squad, drop a complete squad or sweeper, or change the division after scores (D-115, D-117), and an average alone now applies (D-116). A handicap division now needs an `average` on create, append, and `PATCH` to it (D-289, VC-08). Wording is in [registration-api.md](requirements/registration-api.md#vendor-notes-to-send).
- [ ] `npm audit` clean; pinned-version overrides in CLAUDE.md reviewed.

## Production readiness

- [ ] Database backups run, and a restore test passed.
- [ ] Alerts set in Application Insights.
- [ ] Hosting tier decided (the free App Service tier is slow after idle).
- [x] Live score updates reach every open Scores tab, signed in or not, without polling (`SCR-18`, `SCR-20`, D-232; [score-entry.md](requirements/score-entry.md)).
- [x] Live results: squad and sweeper results follow the stream and rank through the last full game, with a Live toggle; the super sweeper has the toggle and keeps its poll; a public TV page scrolls every division (`RES-40` to `RES-56`, D-239 to D-254). At-large and seeding stay on their 15 s poll (D-247).
- [ ] Load test with a full tournament's users and score entry.
- [ ] Tournament lifecycle test: one UI-driven Playwright run on its own database and API (3 divisions, 4 squads, 2 sweepers, about 150 bowlers, 300 squad entries and 150 sweeper entries, scripted failures, hand-written expected results). Manual trigger, plus a job on `main` that deploy does not wait for. Built in stages as the features land. See [lifecycle-e2e.md](plans/lifecycle-e2e.md).
- [x] Several desk users can work at once: lane moves and new registrations show on every open lane page over server-sent events (D-217 to D-219, Q-27), and two people racing for the last seat of a pair get one winner and a clear message for the other (D-216, D-220, Q-28). Scores and Results move to the stream in their own slice (D-222). The hub is one process (D-224).

## People

- [ ] User guide.
- [ ] Walkthrough for the people who run tournaments.
- [ ] Interactive API reference, in the style of [Scalar](https://scalar.com/): a page the API serves from its own OpenAPI document, where a developer reads each route and tries it with the API key. The registration site's developer is the first reader. Settle these when we build it:
  - **Built so far (branch `scalar`):** the page lives at `/reference`, is public, and shows the vendor document from `/openapi/v1.json`. See [api-standards.md](api-standards.md#rules) for its policy. Still open: the items below, from tags on.
  - Where it lives (for example `/docs`), and who may open it. The vendor document at `/openapi/v1.json` is public today (D-114); a page that lists the web-only routes (tournament, division, squad, and sweeper commands) may need sign-in.
  - Tags on every route, so the reference can filter by them as Scalar does. One tag marks the routes the registration site calls (the vendor routes, D-09, such as `Registration site`); the others group the web-only routes by area (`Tournaments`, `Divisions`, `Squads`, `Sweepers`, `Users`). The vendor tag comes from the same list `openapi.ts` already keeps, so a route cannot carry it by mistake, and a test fails when a route has no tag.
  - Whether the document grows to cover the web-only routes, or a second document holds them. Today `openapi.ts` lists only the vendor routes, and a test keeps that list in step with the routes.
  - How the page loads under the `helmet` headers (its scripts and styles need allowing), and that the "try it" button sends the `x-api-key` header and never stores the key.
  - Check the Scalar docs (Context7) before we use its Express package; its API changes between releases.

- [x] SMART scholarship: a youth's winnings are marked on the registration, results, and payout reports (D-317, [requirements/smart-scholarship.md](requirements/smart-scholarship.md)).
- [x] Refund a sweeper entry and keep the super sweeper, with an audit record (D-318, [requirements/sweeper-refunds.md](requirements/sweeper-refunds.md)).
- [x] Reports tab: bowlers and entries by age on the start date, for any signed-in user, to print or download as Excel (D-319, [requirements/reports.md](requirements/reports.md))
- [ ] When the 1099 report is built, leave SMART scholarship money out (confirm with whoever handles the taxes).

## Release candidates

- [ ] `1.0.0-rc.1` tagged and trialled; fix and cut more as needed.

## Found along the way

Add items here as they come up, then move them to a section above.

- [x] Caching reviewed before the 0.2.0 tag. Squad and sweeper results and scores now cache 5 s like the finals routes (`LIVE_CACHE_MS`). Lanes, recap sheets, and registrations do not cache: few viewers, and they go behind auth. See [api-standards.md](api-standards.md#caching). Recheck if a cached route gains sign-in.
