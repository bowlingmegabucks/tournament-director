import { readFileSync } from 'node:fs'

/**
 * The statements in `prisma/admin-override-table.sql`, one per entry (SWR-08). Tests run the same
 * file you run on a real database. Comments are dropped, then the text splits on `;`.
 */
export function adminOverrideSchemaSql(): string[] {
  const text = readFileSync(
    new URL('../../prisma/admin-override-table.sql', import.meta.url),
    'utf8',
  )
  return text
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement !== '')
}
