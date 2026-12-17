import type { AgeFact } from './ageBreakdown.ts'

/** What the age report reads for one tournament. */
export interface AgeFacts {
  /** `YYYY-MM-DD`. */
  startDate: string
  facts: AgeFact[]
}

/** What the report routes need: the Prisma store in production, a list in memory for tests. */
export interface ReportStore {
  /** `undefined` for an unknown tournament. */
  ageFacts(tournamentId: string): Promise<AgeFacts | undefined>
}

/** Report facts kept in memory, for the route tests. */
export function createInMemoryReportStore(
  seed: { tournamentId: string; startDate: string; facts: AgeFact[] }[],
): ReportStore {
  return {
    ageFacts: (tournamentId) => {
      const found = seed.find((entry) => entry.tournamentId === tournamentId)
      return Promise.resolve(found && { startDate: found.startDate, facts: found.facts })
    },
  }
}
