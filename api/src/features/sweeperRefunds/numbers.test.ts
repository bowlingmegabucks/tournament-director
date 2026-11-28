import { describe, expect, it } from 'vitest'
import { createDivision, createLaneEntry, createSweeper } from '../../test/factories.ts'
import type { LaneEntry } from '../lanes/types.ts'
import { buildResultEntries, sweeperPins } from '../results/entries.ts'
import { limitToCountedGames } from '../results/fullGame.ts'
import { buildSuperSweeperEntries, workOutSuperSweeper } from '../results/superSweeper.ts'
import { workOutSweeper } from '../results/sweeperResults.ts'
import { cashSpots } from './plan.ts'

// The owner's example (SWR-07, SWR-10): tonight's sweeper pays 1 in 10 and the super sweeper 1 in 5.
// 40 are entered tonight, 10 of everyone are in the super sweeper, and one of those 10 is refunded.
const division = createDivision({ number: 1, name: 'Open' })
const entries: LaneEntry[] = Array.from({ length: 40 }, (_, index) =>
  createLaneEntry({ divisionId: division.id, superSweeper: index < 10, position: '1A' }),
)
const bowling = entries.slice(1)

const friday = createSweeper({ date: '2026-11-27T18:00:00', complete: true, cashRatio: 10 })
const tonight = createSweeper({ date: '2026-11-28T18:00:00', complete: false, cashRatio: 10 })

const scoresOf = (bowlers: readonly LaneEntry[]) =>
  bowlers.flatMap((entry, index) =>
    [1, 2, 3].map((game) => ({ bowlerId: entry.bowlerId, game, score: 150 + index })),
  )

/** Tonight's results with `entered` on the sheet and everyone but the refunded bowler scored. */
function tonightResults(entered: readonly LaneEntry[]) {
  const built = buildResultEntries(
    entered,
    scoresOf(bowling),
    [division],
    sweeperPins(tonight.bonusPins),
  )
  return { built, outcome: workOutSweeper(built.entries, tonight.cashRatio) }
}

function superResults(enteredTonight: readonly LaneEntry[]) {
  const built = buildSuperSweeperEntries(
    [
      { sweeper: friday, entries, scores: scoresOf(entries) },
      { sweeper: tonight, entries: enteredTonight, scores: scoresOf(bowling) },
    ],
    [division],
  )
  return workOutSuperSweeper(built.entries, 5)
}

describe('40 entered tonight at 1 in 10, 10 in the super sweeper at 1 in 5', () => {
  it('previews the sweeper going from 4 paid to 3', () => {
    expect(cashSpots(40, tonight.cashRatio)).toBe(4)
    expect(cashSpots(39, tonight.cashRatio)).toBe(3)
  })

  it('pays 3 in tonight’s sweeper after the refund', () => {
    const { outcome } = tonightResults(bowling)

    expect(outcome.entryCount).toBe(39)
    expect(outcome.cashCount).toBe(3)
  })

  it('keeps 10 entries and 2 paid in the super sweeper, before and after', () => {
    for (const enteredTonight of [entries, bowling]) {
      const outcome = superResults(enteredTonight)

      expect(outcome.entryCount).toBe(10)
      expect(outcome.cashCount).toBe(2)
    }
  })

  // RES-02: results count bowlers with a stored score, so a no-show already pays no spot.
  it('pays 3 even without the refund while the bowler has no score', () => {
    expect(tonightResults(entries).outcome.cashCount).toBe(3)
  })

  // RES-41: what the refund does change on screen. A bowler with a lane and no score is waited for.
  it('holds back the full-game ranking until the entry is gone', () => {
    const throughGame = (entered: readonly LaneEntry[]) => {
      const { built } = tonightResults(entered)
      return limitToCountedGames(
        built.entries,
        () => 'sweeper',
        new Set(),
        built.waiting,
        () => 'sweeper',
      ).through.get('sweeper')
    }

    expect(throughGame(entries)).toBe(0)
    expect(throughGame(bowling)).toBe(3)
  })
})
