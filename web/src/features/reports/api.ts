import { apiFetch } from '../../shared/apiFetch'
import { apiUrl } from '../../shared/apiUrl'
import { field } from '../../shared/field'
import { readJson } from '../../shared/readJson'
import { TournamentNotFoundError } from '../../shared/tournamentQuery'
import type { AgeReport, AgeRow } from './types'

const isCount = (value: unknown): value is number => typeof value === 'number'

function hasCounts(value: unknown): boolean {
  return (
    isCount(field(value, 'bowlers')) &&
    isCount(field(value, 'squadEntries')) &&
    isCount(field(value, 'sweeperEntries'))
  )
}

function isRow(value: unknown): value is AgeRow {
  const age = field(value, 'age')
  return (age === null || isCount(age)) && hasCounts(value)
}

export async function fetchAgeReport(tournamentId: string): Promise<AgeReport> {
  const failure = 'Failed to load the age report'
  const response = await apiFetch(
    apiUrl(`/v1/tournaments/${encodeURIComponent(tournamentId)}/reports/age`),
  )
  if (response.status === 401) throw new Error('Sign in to see reports.')
  if (response.status === 404) throw new TournamentNotFoundError()
  if (!response.ok) throw new Error(`${failure} (${response.status})`)
  const body = await readJson(response, failure)
  const asOf = field(body, 'asOf')
  const rows = field(body, 'rows')
  const total = field(body, 'total')
  if (typeof asOf !== 'string' || !Array.isArray(rows) || !rows.every(isRow) || !hasCounts(total)) {
    throw new TypeError(`${failure} (unexpected response)`)
  }
  return {
    asOf,
    rows,
    total: {
      bowlers: Number(field(total, 'bowlers')),
      squadEntries: Number(field(total, 'squadEntries')),
      sweeperEntries: Number(field(total, 'sweeperEntries')),
    },
  }
}
