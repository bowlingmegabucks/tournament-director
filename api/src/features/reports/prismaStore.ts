import { withDatabaseErrors, type PrismaClient } from '../../shared/database.ts'
import type { Logger } from '../../shared/logger.ts'
import type { AgeFact } from './ageBreakdown.ts'
import type { ReportStore } from './store.ts'

const day = (value: Date) => value.toISOString().slice(0, 10)

/** The report facts, read from the registrations of one tournament (the table has no tournament id: it comes from the division). */
export function createPrismaReportStore(client: PrismaClient, logger: Logger): ReportStore {
  return {
    ageFacts: (tournamentId) =>
      withDatabaseErrors(logger, async () => {
        const tournament = await client.tournament.findUnique({
          where: { id: tournamentId },
          select: { start: true },
        })
        if (!tournament) return undefined
        const registrations = await client.registration.findMany({
          where: { division: { tournamentId } },
          select: {
            bowlerId: true,
            bowler: { select: { dateOfBirth: true } },
            squads: { select: { squad: { select: { squadType: true } } } },
          },
        })
        const facts = registrations.map((registration): AgeFact => {
          // Squad type 0 is a squad, 1 is a sweeper (the two share a table).
          const sweepers = registration.squads.filter((entry) => entry.squad.squadType === 1)
          return {
            bowlerId: registration.bowlerId,
            dateOfBirth: registration.bowler.dateOfBirth
              ? day(registration.bowler.dateOfBirth)
              : null,
            squadEntries: registration.squads.length - sweepers.length,
            sweeperEntries: sweepers.length,
          }
        })
        return { startDate: day(tournament.start), facts }
      }),
  }
}
