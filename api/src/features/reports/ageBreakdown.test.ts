import { describe, expect, it } from 'vitest'
import { buildAgeBreakdown, type AgeFact } from './ageBreakdown.ts'

const fact = (overrides: Partial<AgeFact> = {}): AgeFact => ({
  bowlerId: 'b1',
  dateOfBirth: '1990-06-15',
  squadEntries: 1,
  sweeperEntries: 0,
  ...overrides,
})

describe('buildAgeBreakdown (AGE-01 to AGE-05)', () => {
  it('counts age on the start date, one less before the birthday (AGE-02)', () => {
    const { rows } = buildAgeBreakdown(
      [
        fact({ bowlerId: 'a', dateOfBirth: '1990-06-15' }),
        fact({ bowlerId: 'b', dateOfBirth: '1990-06-16' }),
      ],
      '2026-06-15',
    )

    expect(rows.map((row) => row.age)).toEqual([35, 36])
  })

  it('counts a bowler once however many registrations and entries they hold (AGE-03)', () => {
    const { rows, total } = buildAgeBreakdown(
      [
        fact({ bowlerId: 'a', squadEntries: 2, sweeperEntries: 1 }),
        fact({ bowlerId: 'a', squadEntries: 1, sweeperEntries: 0 }),
      ],
      '2026-06-15',
    )

    expect(rows).toEqual([{ age: 36, bowlers: 1, squadEntries: 3, sweeperEntries: 1 }])
    expect(total).toEqual({ bowlers: 1, squadEntries: 3, sweeperEntries: 1 })
  })

  it('counts each bowler of an age, and totals every line (AGE-04)', () => {
    const { rows, total } = buildAgeBreakdown(
      [
        fact({ bowlerId: 'a', sweeperEntries: 1 }),
        fact({ bowlerId: 'b', squadEntries: 2 }),
        fact({ bowlerId: 'c', dateOfBirth: '2010-01-01', squadEntries: 0 }),
      ],
      '2026-06-15',
    )

    expect(rows).toEqual([
      { age: 16, bowlers: 1, squadEntries: 0, sweeperEntries: 0 },
      { age: 36, bowlers: 2, squadEntries: 3, sweeperEntries: 1 },
    ])
    expect(total).toEqual({ bowlers: 3, squadEntries: 3, sweeperEntries: 1 })
  })

  it('lists youngest first and puts bowlers with no birth date last (AGE-05)', () => {
    const { rows } = buildAgeBreakdown(
      [
        fact({ bowlerId: 'a', dateOfBirth: null }),
        fact({ bowlerId: 'b', dateOfBirth: '1960-01-01' }),
        fact({ bowlerId: 'c', dateOfBirth: '2012-01-01' }),
      ],
      '2026-06-15',
    )

    expect(rows.map((row) => row.age)).toEqual([14, 66, null])
  })

  it('reports the date it counted on, and nothing for no registrations', () => {
    expect(buildAgeBreakdown([], '2026-06-15')).toEqual({
      asOf: '2026-06-15',
      rows: [],
      total: { bowlers: 0, squadEntries: 0, sweeperEntries: 0 },
    })
  })
})
