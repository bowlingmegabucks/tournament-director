import { displayDate } from '../../shared/dateText'
import type { AgeReport } from './types'

/** What the spreadsheet writer takes for one cell. */
export type SheetCell = string | number | { value: string; fontWeight: 'bold' }
export type SheetRow = SheetCell[]

/** The age shown in a row: the number, or the words for a bowler with no birth date (AGE-05). */
export function ageLabel(age: number | null): string {
  return age === null ? 'No birth date' : String(age)
}

const bold = (value: string): SheetCell => ({ value, fontWeight: 'bold' })

/** The rows of the downloaded spreadsheet (AGE-08): a title, the date ages count on, then the table. */
export function ageSheetRows(report: AgeReport, tournamentName: string): SheetRow[] {
  return [
    [bold(`Bowlers and entries by age: ${tournamentName}`)],
    [`Ages as of ${displayDate(report.asOf)}`],
    [],
    ['Age', 'Bowlers', 'Squad entries', 'Sweeper entries'].map(bold),
    ...report.rows.map((row): SheetRow => [
      ageLabel(row.age),
      row.bowlers,
      row.squadEntries,
      row.sweeperEntries,
    ]),
    [bold('Total'), report.total.bowlers, report.total.squadEntries, report.total.sweeperEntries],
  ]
}

/** A file name from the tournament name: lower case, words joined by dashes. */
export function ageFileName(tournamentName: string): string {
  const slug = tournamentName
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
  return `${slug === '' ? 'tournament' : slug}-age-report.xlsx`
}
