import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { apiKeyHeader } from '../../shared/auth/caller.ts'
import { liveKey } from '../../shared/events/sseRoute.ts'
import { createSweeper, createTournament, testApiKey } from '../../test/factories.ts'
import { createCapturedLogger } from '../../test/logger.ts'
import { recordingEvents } from '../../test/recordingEvents.ts'
import { createSignedInTestApp, createTestApp } from '../../test/testApp.ts'
import { createInMemoryLaneRepository } from '../lanes/repository.ts'
import { field, idOf, noShow, open, person } from '../noShows/noShow.testData.ts'
import { createInMemoryPayoutStore } from '../payouts/store.ts'
import type { PayoutRecord } from '../payouts/types.ts'
import { createInMemoryRegistrationWriter } from '../registrations/writer.ts'
import { createInMemoryScoreRepository } from '../scores/repository.ts'
import { createInMemorySweeperRepository } from '../sweepers/repository.ts'
import { createInMemoryTournamentRepository } from '../tournaments/repository.ts'
import { cashSpots, messages } from './plan.ts'
import { changedMessage } from './routes.ts'
import { createInMemorySweeperRefundStore } from './store.ts'

const tournament = createTournament({ id: idOf(50) })
const friday = createSweeper({ id: idOf(61), date: '2026-11-27T18:00:00', cashRatio: 5 })
const saturday = createSweeper({
  id: idOf(62),
  date: '2026-11-28T18:00:00',
  cashRatio: 5,
  entryFee: 40,
})
const url = `/v1/tournaments/${tournament.id}/registrations/${noShow.registrationId}/sweeper-refunds/${saturday.id}`
const body = { reason: 'Could not bowl Saturday' }

interface Options {
  completed?: boolean
  sweeperComplete?: boolean
  superSweeper?: boolean
  held?: string[]
  scored?: number
  /** Whose score that is; this bowler's unless named. */
  scorer?: string
  cashRatio?: number
  payouts?: PayoutRecord[]
  role?: 'admin' | 'director' | 'scoreKeeper'
  answer?: 'saved' | 'changed'
}

const payout = (over: Partial<PayoutRecord> = {}): PayoutRecord => ({
  id: idOf(700),
  tournamentId: tournament.id,
  source: 'sweeper',
  eventId: saturday.id,
  registrationId: noShow.registrationId,
  amountCents: 10000,
  note: null,
  paid: true,
  ...over,
})

function world(options: Options = {}) {
  const held = options.held ?? [friday.id, saturday.id]
  const recorded = recordingEvents()
  const captured = createCapturedLogger()
  const refunds = createInMemorySweeperRefundStore(options.answer)
  const writer = createInMemoryRegistrationWriter({
    bowlers: [{ id: noShow.bowlerId, firstName: 'Nora', lastName: 'Noshow' } as never],
    registrations: [
      {
        tournamentId: tournament.id,
        registration: {
          id: noShow.registrationId,
          bowlerId: noShow.bowlerId,
          divisionId: open.id,
          average: null,
          superSweeper: options.superSweeper ?? true,
          sessionIds: held,
        },
      },
    ],
    divisions: [{ id: open.id, tournamentId: tournament.id, name: 'Open' }],
    sessions: [friday, saturday].map((sweeper) => ({
      id: sweeper.id,
      tournamentId: tournament.id,
      kind: 'sweeper' as const,
      complete: false,
      date: sweeper.date,
    })),
  })
  // Nine others and this bowler: 10 entries cash 2, and 9 cash 1.
  const entries = [...field(9).map((item) => item.entry), noShow].map((entry) => ({
    sessionId: saturday.id,
    entry,
  }))
  const overrides = {
    tournaments: createInMemoryTournamentRepository(
      [tournament],
      {},
      {
        [tournament.id]: {
          games: 3,
          finalsRatio: 7,
          cashRatio: 5,
          superSweeperCashRatio: 8,
          completed: options.completed ?? false,
        },
      },
    ),
    sweepers: createInMemorySweeperRepository(
      [
        friday,
        {
          ...saturday,
          complete: options.sweeperComplete ?? false,
          cashRatio: options.cashRatio ?? saturday.cashRatio,
        },
      ].map((sweeper) => ({
        tournamentId: tournament.id,
        sweeper,
      })),
    ),
    lanes: createInMemoryLaneRepository(entries),
    scores: createInMemoryScoreRepository(
      options.scored === undefined
        ? []
        : [
            {
              sessionId: saturday.id,
              score: {
                bowlerId: options.scorer ?? noShow.bowlerId,
                game: 1,
                score: options.scored,
              },
            },
          ],
    ),
    registrationWriter: writer.writer,
    payoutStore: createInMemoryPayoutStore(options.payouts ?? []).store,
    sweeperRefundStore: refunds.store,
    events: recorded.events,
    logger: captured.logger,
  }
  return {
    app: createSignedInTestApp(overrides, options.role ?? 'admin'),
    overrides,
    commands: refunds.commands,
    published: recorded.published,
    captured,
  }
}

describe('who may refund a sweeper entry (SWR-01)', () => {
  it.each(['director', 'scoreKeeper'] as const)('refuses a %s with 403', async (role) => {
    const { app, commands } = world({ role })

    expect((await request(app).get(url)).status).toBe(403)
    expect((await request(app).post(url).send(body)).status).toBe(403)
    expect(commands).toEqual([])
  })

  it('refuses a caller with no sign-in with 401 and the API key with 403', async () => {
    const app = createTestApp(world().overrides)

    expect((await request(app).post(url).send(body)).status).toBe(401)
    expect((await request(app).post(url).set(apiKeyHeader, testApiKey).send(body)).status).toBe(403)
  })
})

describe('the preview (SWR-07)', () => {
  it('says what the sweeper loses and what it refunds, and saves nothing', async () => {
    const { app, commands } = world()

    const response = await request(app).get(url)

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      preview: {
        bowlerName: 'Nora Noshow',
        sweeper: { id: saturday.id, date: saturday.date },
        entryFee: 40,
        entriesBefore: 10,
        entriesAfter: 9,
        cashSpotsBefore: 2,
        cashSpotsAfter: 1,
      },
    })
    expect(commands).toEqual([])
  })

  it('ignores the zeros of an open sweeper', async () => {
    expect((await request(world({ scored: 0 }).app).get(url)).status).toBe(200)
  })

  it('answers 404 for a sweeper the bowler is not in', async () => {
    const response = await request(world({ held: [friday.id] }).app).get(url)

    expect(response.status).toBe(404)
    expect(response.body.message).toBe('This bowler is not entered in this sweeper')
  })
})

describe('what the preview cannot work out', () => {
  it.each([
    ['tournament', url.replace(tournament.id, idOf(999)), 'Tournament not found'],
    ['sweeper', url.replace(saturday.id, idOf(999)), 'Sweeper not found'],
  ])('answers 404 for an unknown %s', async (_name, unknown, message) => {
    const response = await request(world().app).get(unknown)

    expect(response.status).toBe(404)
    expect(response.body.message).toBe(message)
  })

  it('answers 422 and names the ratio when the sweeper has no cash ratio', async () => {
    const { app } = world({ cashRatio: 0 })

    const response = await request(app).get(url)

    expect(response.status).toBe(422)
    expect(response.body.message).toContain("This sweeper's cash ratio is 0")
  })
})

describe('refusals (SWR-02 to SWR-05)', () => {
  it.each([
    ['a complete tournament', { completed: true }, 'tournament'],
    ['a complete sweeper', { sweeperComplete: true }, 'sweeper'],
    ['no super sweeper', { superSweeper: false }, 'superSweeper'],
    ['their only sweeper', { held: [saturday.id] }, 'onlySweeper'],
    ['a score in the sweeper', { scored: 180 }, 'scores'],
    ['a payout for the sweeper', { payouts: [payout()] }, 'payout'],
  ] as const)('refuses %s with 409 and saves nothing', async (_name, options, key) => {
    const { app, commands } = world(options as Options)

    const response = await request(app).post(url).send(body)

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ message: messages[key], errors: { [key]: messages[key] } })
    expect(commands).toEqual([])
  })

  it.each([
    ['another sweeper', payout({ eventId: friday.id })],
    ['another bowler', payout({ registrationId: person(1).registrationId })],
    ['the super sweeper', payout({ source: 'superSweeper', eventId: tournament.id })],
    ['a squad with the same id', payout({ source: 'squad' })],
  ])('allows a payout for %s', async (_name, record) => {
    expect((await request(world({ payouts: [record] }).app).get(url)).status).toBe(200)
  })
})

describe("another bowler's score (SWR-04)", () => {
  it('does not stop the refund', async () => {
    const { app } = world({ scored: 180, scorer: person(1).bowlerId })

    expect((await request(app).get(url)).status).toBe(200)
  })
})

describe('the save (SWR-06, SWR-08, SWR-09)', () => {
  it('sends the command with the reason, tells the screens, and logs ids only', async () => {
    const { app, commands, published, captured } = world()

    const response = await request(app).post(url).send({ reason: '  Could not bowl Saturday ' })

    expect(response.status).toBe(204)
    expect(commands).toEqual([
      {
        tournamentId: tournament.id,
        sweeperId: saturday.id,
        registrationId: noShow.registrationId,
        bowlerId: noShow.bowlerId,
        entryFee: 40,
        reason: 'Could not bowl Saturday',
        actorId: expect.any(String),
      },
    ])
    expect(published).toContainEqual({ sessionId: saturday.id, kind: 'entries' })
    // The TV page asks again too.
    expect(published).toContainEqual({ sessionId: liveKey(tournament.id), kind: 'entries' })
    expect(captured.records()).toContainEqual(
      expect.objectContaining({
        msg: 'Sweeper entry refunded, super sweeper kept',
        actorId: commands[0]?.actorId,
        tournamentId: tournament.id,
        sweeperId: saturday.id,
        registrationId: noShow.registrationId,
      }),
    )
    const lines = JSON.stringify(captured.records())
    expect(lines).toContain('Sweeper entry refunded, super sweeper kept')
    expect(lines).not.toContain('Could not bowl')
    expect(lines).not.toContain('Noshow')
  })

  it('still answers 204 when telling the screens fails', async () => {
    const { app, commands, overrides, captured } = world()
    vi.spyOn(overrides.events, 'publish').mockImplementation(() => {
      throw new Error('hub down')
    })

    const response = await request(app).post(url).send(body)

    expect(response.status).toBe(204)
    expect(commands).toHaveLength(1)
    expect(captured.records()).toContainEqual(
      expect.objectContaining({
        msg: 'Could not publish a sweeper refund',
        tournamentId: tournament.id,
        sweeperId: saturday.id,
      }),
    )
  })

  it('drops the cached super sweeper results, so the next read is new', async () => {
    const { app, overrides } = world()
    const reads = vi.spyOn(overrides.scores, 'listScores')
    const results = `/v1/tournaments/${tournament.id}/super-sweeper`
    /** How many score reads one results request costs: none when the answer is cached. */
    const cost = async () => {
      const before = reads.mock.calls.length
      expect((await request(app).get(results)).status).toBe(200)
      return reads.mock.calls.length - before
    }

    expect(await cost()).toBeGreaterThan(0)
    expect(await cost()).toBe(0)
    expect((await request(app).post(url).send(body)).status).toBe(204)

    expect(await cost()).toBeGreaterThan(0)
  })

  it.each([
    [{}, undefined],
    [{ reason: '   ' }, 'Enter why the entry is being refunded.'],
    [{ reason: 'x'.repeat(501) }, 'Reason must be 500 characters or fewer.'],
  ])('answers 400 for %j', async (sent, message) => {
    const { app, commands } = world()

    const response = await request(app).post(url).send(sent)

    expect(response.status).toBe(400)
    expect(response.body.errors.reason).toEqual(message ?? expect.any(String))
    expect(commands).toEqual([])
  })

  it('answers 409 when the facts changed under it', async () => {
    const { app, published } = world({ answer: 'changed' })

    const response = await request(app).post(url).send(body)

    expect(response.status).toBe(409)
    expect(response.body.message).toBe(changedMessage)
    expect(published).toEqual([])
  })
})

describe('cashSpots', () => {
  it.each([
    [0, 0],
    [1, 1],
    [4, 1],
    [10, 2],
    [14, 2],
  ])('with %i entries at 1 in 5 cashes %i', (entries, spots) => {
    expect(cashSpots(entries, 5)).toBe(spots)
  })
})
