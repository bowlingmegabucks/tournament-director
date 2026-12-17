/** One line of the age report. `age` is `null` for bowlers with no birth date (AGE-05). */
export interface AgeRow {
  age: number | null
  bowlers: number
  squadEntries: number
  sweeperEntries: number
}

/** Bowlers and entries by age, as `GET /v1/tournaments/:id/reports/age` sends it (AGE-01). */
export interface AgeReport {
  /** `YYYY-MM-DD`: the tournament's start date, the day every age counts on (AGE-02). */
  asOf: string
  rows: AgeRow[]
  total: Omit<AgeRow, 'age'>
}
