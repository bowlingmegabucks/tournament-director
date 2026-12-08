import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { apiKeyHeader } from '../../shared/auth/caller.ts'
import { createTournament, testApiKey } from '../../test/factories.ts'
import { createSignedInTestApp, createTestApp } from '../../test/testApp.ts'
import { createTestAuth, signInCookie, testPassword } from '../../test/testAuth.ts'
import { createInMemoryReportStore } from './store.ts'

const tournament = createTournament()
const store = createInMemoryReportStore([
  {
    tournamentId: tournament.id,
    startDate: '2026-06-15',
    facts: [
      { bowlerId: 'a', dateOfBirth: '1990-06-15', squadEntries: 2, sweeperEntries: 1 },
      { bowlerId: 'b', dateOfBirth: null, squadEntries: 1, sweeperEntries: 0 },
    ],
  },
])
const path = (id: string) => `/v1/tournaments/${id}/reports/age`

describe('GET /v1/tournaments/:id/reports/age (AGE-01, AGE-06)', () => {
  it.each(['scoreKeeper', 'director', 'admin'] as const)(
    'answers a %s with the counts',
    async (role) => {
      const app = createSignedInTestApp({ reportStore: store }, role)

      const response = await request(app).get(path(tournament.id))

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        asOf: '2026-06-15',
        rows: [
          { age: 36, bowlers: 1, squadEntries: 2, sweeperEntries: 1 },
          { age: null, bowlers: 1, squadEntries: 1, sweeperEntries: 0 },
        ],
        total: { bowlers: 2, squadEntries: 3, sweeperEntries: 1 },
      })
    },
  )

  it('holds no name and no date of birth', async () => {
    const app = createSignedInTestApp({ reportStore: store })

    const response = await request(app).get(path(tournament.id))

    expect(JSON.stringify(response.body)).not.toMatch(/1990|bowlerId/)
  })

  it('answers 404 for an unknown tournament', async () => {
    const app = createSignedInTestApp({ reportStore: store })

    const response = await request(app).get(path('7c1e0a52-3f55-4c0e-9a5b-1d2f6b8e4a09'))

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ message: 'Tournament not found' })
  })

  it('answers 400 for an id that is not a UUID', async () => {
    const app = createSignedInTestApp({ reportStore: store })

    expect((await request(app).get(path('nope'))).status).toBe(400)
  })

  it('answers 401 to a caller who is not signed in', async () => {
    const response = await request(createTestApp({ reportStore: store })).get(path(tournament.id))

    expect(response.status).toBe(401)
  })

  it('answers 403 to the API key, which the registration site never needs here', async () => {
    const response = await request(createTestApp({ reportStore: store }))
      .get(path(tournament.id))
      .set(apiKeyHeader, testApiKey)

    expect(response.status).toBe(403)
  })

  it('answers a signed-in user who holds no role (AGE-06: any role)', async () => {
    const { auth } = createTestAuth()
    await auth.api.createUser({
      body: { email: 'ada@example.com', password: testPassword, name: 'Ada' },
    })
    const cookie = await signInCookie(auth)

    const response = await request(createTestApp({ auth, reportStore: store }))
      .get(path(tournament.id))
      .set('Cookie', cookie)

    expect(response.status).toBe(200)
  })
})
