import { http, HttpResponse } from 'msw'
import type { AgeReport } from '../features/reports/types'

/** A demo age report for `npm run dev:mocks` and the pull request build (AGE-01). Counts only, as the API sends. */
export const demoAgeReport: AgeReport = {
  asOf: '2026-10-23',
  rows: [
    { age: 14, bowlers: 1, squadEntries: 2, sweeperEntries: 1 },
    { age: 17, bowlers: 2, squadEntries: 3, sweeperEntries: 0 },
    { age: 42, bowlers: 5, squadEntries: 9, sweeperEntries: 4 },
    { age: 67, bowlers: 3, squadEntries: 4, sweeperEntries: 2 },
    { age: null, bowlers: 1, squadEntries: 1, sweeperEntries: 0 },
  ],
  total: { bowlers: 12, squadEntries: 19, sweeperEntries: 7 },
}

export const reportHandlers = [
  http.get('/v1/tournaments/:id/reports/age', () => HttpResponse.json(demoAgeReport)),
]
