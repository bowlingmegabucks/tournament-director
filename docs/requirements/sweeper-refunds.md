# Refund a sweeper entry and keep the super sweeper

New: legacy has no way to do this. Issue [#90](https://github.com/bowlingmegabucks/tournament-director/issues/90), part of Admin Overrides ([#88](https://github.com/bowlingmegabucks/tournament-director/issues/88)). Decision: D-318 in [decisions-and-questions.md](../migration/decisions-and-questions.md).

A bowler pays for two sweepers and the super sweeper, bowls the first, and cannot bowl the second. An official refunds the second sweeper's entry fee but not the super sweeper fee.

## Rules

| ID     | Rule                                                                                                                                                                                                                                                            |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SWR-01 | Admin only (`entries.override`). Web only; the API key cannot reach it.                                                                                                                                                                                         |
| SWR-02 | Refused on a complete tournament or a complete sweeper.                                                                                                                                                                                                         |
| SWR-03 | Refused unless the registration is in the super sweeper and holds another sweeper of the tournament, which is how the super sweeper finds the bowler.                                                                                                           |
| SWR-04 | Refused once the bowler has a score above 0 in the sweeper.                                                                                                                                                                                                     |
| SWR-05 | Refused while the bowler has a payout for the sweeper.                                                                                                                                                                                                          |
| SWR-06 | The save removes the sweeper entry (with its lane, zero scores, and did-not-finish flag). The super sweeper stays on.                                                                                                                                           |
| SWR-07 | Before saving, the admin sees the fee to refund and the sweeper's registered entries and cash spots, before and after. Results count only bowlers with a score (`RES-02`). The app records no money.                                                            |
| SWR-08 | A reason is required (1 to 500 characters). One transaction writes the change and a row in `AdminOverrides`: who, when, before, after, and why.                                                                                                                 |
| SWR-09 | The log line holds ids only, never the reason or a name. Open screens refresh.                                                                                                                                                                                  |
| SWR-10 | The refunded sweeper counts nothing for the bowler: no sweeper entry, cash spot, or ratio. The super sweeper still lists and counts the bowler, with no score for it. Once that sweeper is complete, it marks the bowler as having missed it, as for a no-show. |

There is no undo.

## Routes

Under `/v1/tournaments/{id}/registrations/{registrationId}/sweeper-refunds/{sweeperId}`, access `entries.override`.

| Route  | Body         | Answers                                             |
| ------ | ------------ | --------------------------------------------------- |
| `GET`  |              | `200 { preview }`, `404`, `409 { message, errors }` |
| `POST` | `{ reason }` | `204`, `400 { message, errors }`, `404`, `409`      |

## Screen

The edit registration page offers one "Refund ... sweeper" button in the Danger zone for each sweeper that can be refunded. The buttons are disabled while the edit form has unsaved changes.

## Known limits

- The refunded bowler no longer holds every sweeper. The registration site's update (`PATCH /v1/registrations/{id}`) and an append through Add registration refuse such a registration (`REG-35`). Use Edit registration.
- Removing another of their sweepers on Edit registration still asks to take the super sweeper off first.
- No-show moves do not write to `AdminOverrides` yet ([#89](https://github.com/bowlingmegabucks/tournament-director/issues/89)).

## Tests

| What                                                    | Where                                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Access, refusals, preview, save, log (SWR-01 to SWR-09) | `api/src/features/sweeperRefunds/routes.test.ts`                                          |
| The transaction and the audit row (SWR-06, SWR-08)      | `api/src/features/sweeperRefunds/prismaStore.db.test.ts`                                  |
| The super sweeper figures (SWR-10)                      | `api/src/features/results/superSweeper.test.ts`                                           |
| Button, dialog, access                                  | `web/src/features/sweeperRefunds/SweeperRefund.test.tsx`, `web/e2e/sweeperRefund.spec.ts` |
