import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from '../../mocks/server'
import { TournamentNotFoundError } from '../../shared/tournamentQuery'
import { fetchAgeReport } from './api'
import type { AgeReport } from './types'

const tournamentId = '11111111-1111-4111-8111-111111111111'

const row = { age: 17, bowlers: 2, squadEntries: 3, sweeperEntries: 1 }
const total = { bowlers: 2, squadEntries: 3, sweeperEntries: 1 }
const report: AgeReport = { asOf: '2026-10-23', rows: [row], total }

function serve(answer: () => Response) {
  server.use(http.get(`/v1/tournaments/${tournamentId}/reports/age`, answer))
}

describe('fetchAgeReport (AGE-01)', () => {
  it('returns the date, the rows, and the totals', async () => {
    serve(() => HttpResponse.json(report))

    await expect(fetchAgeReport(tournamentId)).resolves.toEqual(report)
  })

  it('accepts a row for bowlers with no birth date (AGE-05)', async () => {
    serve(() => HttpResponse.json({ ...report, rows: [{ ...row, age: null }] }))

    await expect(fetchAgeReport(tournamentId)).resolves.toHaveProperty('rows.0.age', null)
  })

  it('asks a signed-out caller to sign in (AGE-06)', async () => {
    serve(() => new HttpResponse(null, { status: 401 }))

    await expect(fetchAgeReport(tournamentId)).rejects.toThrow('Sign in to see reports.')
  })

  it('reports a missing tournament', async () => {
    serve(() => new HttpResponse(null, { status: 404 }))

    await expect(fetchAgeReport(tournamentId)).rejects.toThrow(TournamentNotFoundError)
  })

  it('names the status of any other failure', async () => {
    serve(() => new HttpResponse(null, { status: 503 }))

    await expect(fetchAgeReport(tournamentId)).rejects.toThrow(
      'Failed to load the age report (503)',
    )
  })

  it('names the report when the body is not JSON', async () => {
    serve(() => HttpResponse.text('<html>'))

    await expect(fetchAgeReport(tournamentId)).rejects.toThrow('Failed to load the age report')
  })

  it.each([
    ['no date', { ...report, asOf: undefined }],
    ['rows that are not a list', { ...report, rows: {} }],
    ['a row with a text age', { ...report, rows: [{ ...row, age: '17' }] }],
    ['a row with no bowler count', { ...report, rows: [{ ...row, bowlers: undefined }] }],
    ['a row with no squad count', { ...report, rows: [{ ...row, squadEntries: undefined }] }],
    ['a row with no sweeper count', { ...report, rows: [{ ...row, sweeperEntries: '1' }] }],
    ['one bad row among good ones', { ...report, rows: [row, { age: 20 }] }],
    ['no total', { ...report, total: undefined }],
    ['a total with no bowler count', { ...report, total: { ...total, bowlers: null } }],
  ])('refuses a body with %s', async (_name, body) => {
    serve(() => HttpResponse.json(body))

    await expect(fetchAgeReport(tournamentId)).rejects.toThrow(
      'Failed to load the age report (unexpected response)',
    )
  })
})
