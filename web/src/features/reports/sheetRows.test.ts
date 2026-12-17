import { describe, expect, it } from 'vitest'
import { ageFileName, ageLabel, ageSheetRows } from './sheetRows'
import type { AgeReport } from './types'

const report: AgeReport = {
  asOf: '2026-10-23',
  rows: [
    { age: 17, bowlers: 2, squadEntries: 3, sweeperEntries: 1 },
    { age: null, bowlers: 1, squadEntries: 1, sweeperEntries: 0 },
  ],
  total: { bowlers: 3, squadEntries: 4, sweeperEntries: 1 },
}

describe('ageLabel (AGE-05)', () => {
  it('shows the age, or words when there is no birth date', () => {
    expect(ageLabel(17)).toBe('17')
    expect(ageLabel(null)).toBe('No birth date')
  })
})

describe('ageSheetRows (AGE-08)', () => {
  it('writes a title, the date ages count on, a header, each line, and the total', () => {
    expect(ageSheetRows(report, 'Spring Open')).toEqual([
      [{ value: 'Bowlers and entries by age: Spring Open', fontWeight: 'bold' }],
      ['Ages as of 10/23/2026'],
      [],
      [
        { value: 'Age', fontWeight: 'bold' },
        { value: 'Bowlers', fontWeight: 'bold' },
        { value: 'Squad entries', fontWeight: 'bold' },
        { value: 'Sweeper entries', fontWeight: 'bold' },
      ],
      ['17', 2, 3, 1],
      ['No birth date', 1, 1, 0],
      [{ value: 'Total', fontWeight: 'bold' }, 3, 4, 1],
    ])
  })
})

describe('ageFileName', () => {
  it('makes a file name from the tournament name', () => {
    expect(ageFileName('Spring Open 2026!')).toBe('spring-open-2026-age-report.xlsx')
  })

  it('joins a run of other characters into one dash and trims the ends', () => {
    expect(ageFileName(' -- Spring  &  Open! ')).toBe('spring-open-age-report.xlsx')
  })

  it('falls back when the name has no letters or digits', () => {
    expect(ageFileName('???')).toBe('tournament-age-report.xlsx')
  })
})
