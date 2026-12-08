import { ageOn } from '../registrations/eligibility.ts'

/** One registration, with what the age report counts (AGE-01). */
export interface AgeFact {
  bowlerId: string
  /** `YYYY-MM-DD`, or `null` when the bowler has none. */
  dateOfBirth: string | null
  squadEntries: number
  sweeperEntries: number
}

/** One line of the report. `age` is `null` for bowlers with no birth date. */
export interface AgeRow {
  age: number | null
  bowlers: number
  squadEntries: number
  sweeperEntries: number
}

export interface AgeBreakdown {
  /** `YYYY-MM-DD`: the tournament's start date, the day every age counts on (AGE-02). */
  asOf: string
  rows: AgeRow[]
  total: Omit<AgeRow, 'age'>
}

/**
 * Group the registrations by age on `asOf` (AGE-01 to AGE-05). A bowler counts once in `bowlers`,
 * even with two registrations; every squad or sweeper entry counts in its own column. Youngest
 * first, bowlers with no birth date last. The report holds counts only, never a date of birth.
 */
export function buildAgeBreakdown(facts: readonly AgeFact[], asOf: string): AgeBreakdown {
  const byAge = new Map<number | null, { people: Set<string>; squad: number; sweeper: number }>()
  const everyone = new Set<string>()
  let squadEntries = 0
  let sweeperEntries = 0

  for (const fact of facts) {
    const age = fact.dateOfBirth === null ? null : ageOn(fact.dateOfBirth, asOf)
    const line = byAge.get(age) ?? { people: new Set<string>(), squad: 0, sweeper: 0 }
    line.people.add(fact.bowlerId)
    line.squad += fact.squadEntries
    line.sweeper += fact.sweeperEntries
    byAge.set(age, line)
    everyone.add(fact.bowlerId)
    squadEntries += fact.squadEntries
    sweeperEntries += fact.sweeperEntries
  }

  const rows = [...byAge.entries()]
    .map(([age, line]): AgeRow => ({
      age,
      bowlers: line.people.size,
      squadEntries: line.squad,
      sweeperEntries: line.sweeper,
    }))
    .sort((a, b) => (a.age ?? Infinity) - (b.age ?? Infinity))

  return { asOf, rows, total: { bowlers: everyone.size, squadEntries, sweeperEntries } }
}
