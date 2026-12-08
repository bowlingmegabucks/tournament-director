import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest'
import { createDatabaseClient, type PrismaClient } from '../../shared/database.ts'
import { legacyRows } from '../../test/legacyRows.ts'
import { createCapturedLogger } from '../../test/logger.ts'
import { resetDatabase } from '../../test/resetDatabase.ts'
import { createPrismaReportStore } from './prismaStore.ts'

describe('Prisma report store', () => {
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

  const store = () => createPrismaReportStore(client, createCapturedLogger().logger)
  const run = (sql: string, ...values: unknown[]) => client.$executeRawUnsafe(sql, ...values)

  it('reads the start date and one fact for each registration (AGE-01)', async () => {
    const rows = legacyRows(client)
    const tournamentId = await rows.tournament({ start: '2026-10-23' })
    const divisionId = await rows.division(tournamentId)
    const squadId = await rows.session(tournamentId, 'squad', '2026-10-24 09:00:00')
    const otherSquadId = await rows.session(tournamentId, 'squad', '2026-10-24 13:00:00')
    const sweeperId = await rows.session(tournamentId, 'sweeper', '2026-10-25 09:00:00')
    const ray = await rows.registration(divisionId)
    await rows.squadEntry(ray.registrationId, squadId)
    await rows.squadEntry(ray.registrationId, otherSquadId)
    await rows.squadEntry(ray.registrationId, sweeperId)
    const noBirthDate = await rows.registration(divisionId)
    await run('UPDATE Bowlers SET DateOfBirth = NULL WHERE Id = ?', noBirthDate.bowlerId)

    const found = await store().ageFacts(tournamentId)

    expect(found?.startDate).toBe('2026-10-23')
    expect(found?.facts).toHaveLength(2)
    expect(found?.facts).toContainEqual({
      bowlerId: ray.bowlerId,
      dateOfBirth: '1980-01-01',
      squadEntries: 2,
      sweeperEntries: 1,
    })
    expect(found?.facts).toContainEqual({
      bowlerId: noBirthDate.bowlerId,
      dateOfBirth: null,
      squadEntries: 0,
      sweeperEntries: 0,
    })
  })

  it('leaves out the registrations of another tournament (AGE-01)', async () => {
    const rows = legacyRows(client)
    const mine = await rows.tournament()
    const theirs = await rows.tournament()
    await rows.registration(await rows.division(mine))
    await rows.registration(await rows.division(theirs))

    const found = await store().ageFacts(mine)

    expect(found?.facts).toHaveLength(1)
  })

  it('answers undefined for an unknown tournament', async () => {
    expect(await store().ageFacts(crypto.randomUUID())).toBeUndefined()
  })
})
