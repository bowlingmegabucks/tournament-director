import { describe, expect, it, vi } from 'vitest'
import { downloadAgeSheet } from './exportXlsx'
import { ageSheetRows } from './sheetRows'
import type { AgeReport } from './types'

const toFile = vi.hoisted(() => vi.fn())
const write = vi.hoisted(() => vi.fn(() => ({ toFile })))
vi.mock('write-excel-file/browser', () => ({ default: write }))

const report: AgeReport = {
  asOf: '2026-10-23',
  rows: [{ age: 17, bowlers: 2, squadEntries: 3, sweeperEntries: 1 }],
  total: { bowlers: 2, squadEntries: 3, sweeperEntries: 1 },
}

describe('downloadAgeSheet (AGE-08)', () => {
  it('writes the sheet rows to a file named for the tournament', async () => {
    await downloadAgeSheet(report, 'Spring Open')

    expect(write).toHaveBeenCalledWith(ageSheetRows(report, 'Spring Open'))
    expect(toFile).toHaveBeenCalledWith('spring-open-age-report.xlsx')
  })
})
