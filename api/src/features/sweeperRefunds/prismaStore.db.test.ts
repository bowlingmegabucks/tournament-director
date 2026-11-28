import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest'
import { createDatabaseClient, type PrismaClient } from '../../shared/database.ts'
import { legacyRows } from '../../test/legacyRows.ts'
import { createCapturedLogger } from '../../test/logger.ts'
import { resetDatabase } from '../../test/resetDatabase.ts'
import { createPrismaLaneRepository } from '../lanes/prismaRepository.ts'
import { createPrismaPayoutStore } from '../payouts/prismaStore.ts'
import { createPrismaRegistrationWriter } from '../registrations/prismaWriter.ts'
import { createPrismaScoreRepository } from '../scores/prismaRepository.ts'
import { createPrismaSweeperRepository } from '../sweepers/prismaRepository.ts'
import { createPrismaTournamentRepository } from '../tournaments/prismaRepository.ts'
import { planSweeperRefund } from './plan.ts'
import { createPrismaSweeperRefundStore } from './prismaStore.ts'
import type { SweeperRefundCommand } from './store.ts'

describe('Prisma sweeper refund store', () => {
  let client: PrismaClient

  beforeAll(() => {
    client = createDatabaseClient(inject('databaseUrl'))
  })
  afterAll(async () => {
    await client.$disconnect()
  })
  beforeEach(async () => {
    await resetDatabase(client)
  })

  const store = () => createPrismaSweeperRefundStore(client, createCapturedLogger().logger)
  const run = (sql: string, ...values: unknown[]) => client.$executeRawUnsafe(sql, ...values)

  async function world() {
    const rows = legacyRows(client)
    const tournamentId = await rows.tournament()
    const divisionId = await rows.division(tournamentId)
    const friday = await rows.session(tournamentId, 'sweeper', '2026-11-27 18:00:00')
    const saturday = await rows.session(tournamentId, 'sweeper', '2026-11-28 18:00:00')
    const bowler = await rows.registration(divisionId)
    await run('UPDATE Registrations SET SuperSweeper = 1 WHERE Id = ?', bowler.registrationId)
    await rows.squadEntry(bowler.registrationId, friday)
    await rows.squadEntry(bowler.registrationId, saturday, '3A')
    await rows.score(bowler.bowlerId, friday)
    // An open sweeper holds zeros, and may hold a did-not-finish flag (SWR-06).
    await run(
      'INSERT INTO SquadScores (BowlerId, SquadId, Game, Score) VALUES (?, ?, 1, 0)',
      bowler.bowlerId,
      saturday,
    )
    await client.sessionDnf.create({
      data: { sessionId: saturday, registrationId: bowler.registrationId },
    })
    const command: SweeperRefundCommand = {
      tournamentId,
      sweeperId: saturday,
      registrationId: bowler.registrationId,
      bowlerId: bowler.bowlerId,
      entryFee: 40,
      reason: 'Could not bowl Saturday',
      actorId: 'admin-1',
    }
    return { friday, saturday, ...bowler, command }
  }

  const held = async (registrationId: string) =>
    (await client.squadRegistration.findMany({ where: { registrationId } })).map(
      (row) => row.squadId,
    )

  it('removes the one entry, keeps the super sweeper and other scores, and records why', async () => {
    const { friday, saturday, registrationId, bowlerId, command } = await world()

    expect(await store().apply(command)).toBe('saved')

    expect(await held(registrationId)).toEqual([friday])
    expect(await client.registration.findUnique({ where: { id: registrationId } })).toMatchObject({
      superSweeper: true,
    })
    expect(await client.squadScore.count({ where: { bowlerId, squadId: friday } })).toBe(1)
    expect(await client.squadScore.count({ where: { bowlerId, squadId: saturday } })).toBe(0)
    expect(await client.sessionDnf.count({ where: { registrationId } })).toBe(0)
    const [record] = await client.adminOverride.findMany()
    expect(record).toMatchObject({
      actorId: 'admin-1',
      action: 'sweeperRefund',
      tournamentId: command.tournamentId,
      registrationId,
      squadId: saturday,
      reason: 'Could not bowl Saturday',
    })
    expect(JSON.parse(record?.beforeState ?? '')).toEqual({
      superSweeper: true,
      sweeperIds: [friday, saturday].sort((a, b) => a.localeCompare(b)),
    })
    expect(JSON.parse(record?.afterState ?? '')).toEqual({
      superSweeper: true,
      sweeperIds: [friday],
      refundedEntryFee: 40,
    })
  })

  it('plans from the stored rows, and the plan saves', async () => {
    const { saturday, registrationId, command } = await world()
    await run('UPDATE Squads SET CashRatio = 5.0, SweeperEntryFee = 40, Games = 3')
    const { logger } = createCapturedLogger()

    const planned = await planSweeperRefund(
      {
        tournaments: createPrismaTournamentRepository(client, logger),
        sweepers: createPrismaSweeperRepository(client, logger),
        lanes: createPrismaLaneRepository(client, logger),
        scores: createPrismaScoreRepository(client, logger),
        payouts: createPrismaPayoutStore(client, logger),
        writer: createPrismaRegistrationWriter(client, logger),
      },
      { tournamentId: command.tournamentId, sweeperId: saturday, registrationId },
    )

    expect(planned.preview).toMatchObject({
      bowlerName: 'Ray Baptiste',
      entryFee: 40,
      entriesBefore: 1,
      entriesAfter: 0,
    })
    expect(await store().apply({ ...planned.command, actorId: 'admin-1', reason: 'Ill' })).toBe(
      'saved',
    )
    expect(await held(registrationId)).not.toContain(saturday)
  })

  it.each([
    ['the sweeper completes', 'UPDATE Squads SET Complete = 1'],
    ['the tournament completes', 'UPDATE Tournaments SET Completed = 1'],
    ['the super sweeper goes off', 'UPDATE Registrations SET SuperSweeper = 0'],
  ])('writes nothing when %s first', async (_name, sql) => {
    const { registrationId, command } = await world()
    await run(sql)

    expect(await store().apply(command)).toBe('changed')

    expect(await held(registrationId)).toHaveLength(2)
    expect(await client.adminOverride.count()).toBe(0)
  })

  it('writes nothing once a score is saved in the sweeper', async () => {
    const { saturday, registrationId, bowlerId, command } = await world()
    await legacyRows(client).score(bowlerId, saturday, 2)

    expect(await store().apply(command)).toBe('changed')

    expect(await held(registrationId)).toHaveLength(2)
  })

  const payoutFor = (command: SweeperRefundCommand, eventId: string) =>
    client.payout.create({
      data: {
        id: crypto.randomUUID(),
        tournamentId: command.tournamentId,
        source: 'sweeper',
        eventId,
        registrationId: command.registrationId,
        amount: 50,
        createdAt: new Date(),
        createdBy: 'admin-1',
        updatedAt: new Date(),
        updatedBy: 'admin-1',
      },
    })

  it('writes nothing once a payout is saved for the sweeper', async () => {
    const { saturday, registrationId, command } = await world()
    await payoutFor(command, saturday)

    expect(await store().apply(command)).toBe('changed')

    expect(await held(registrationId)).toHaveLength(2)
    expect(await client.adminOverride.count()).toBe(0)
  })

  it('saves with a payout for another sweeper', async () => {
    const { friday, command } = await world()
    await payoutFor(command, friday)

    expect(await store().apply(command)).toBe('saved')
  })

  it('writes nothing when it is already their only sweeper', async () => {
    const { friday, registrationId, command } = await world()
    await client.squadRegistration.deleteMany({ where: { registrationId, squadId: friday } })

    expect(await store().apply(command)).toBe('changed')

    expect(await held(registrationId)).toHaveLength(1)
  })
})
