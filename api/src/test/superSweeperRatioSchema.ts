import { readFileSync } from 'node:fs'

/**
 * The statements in `prisma/super-sweeper-ratio-column.sql`, one per entry. Tests run the same
 * file you run on a real database. Comments are dropped, then the text splits on `;`.
 */
export function superSweeperRatioSchemaSql(): string[] {
  const text = readFileSync(
    new URL('../../prisma/super-sweeper-ratio-column.sql', import.meta.url),
    'utf8',
  )
  return text
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement !== '')
}
