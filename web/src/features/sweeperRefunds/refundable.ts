import type { EditInfo } from '../registrations/types'
import type { Sweeper } from '../sweepers/types'

/**
 * The sweepers the page offers to refund (SWR-02 to SWR-05): a super sweeper bowler with another
 * sweeper to stay in, on a sweeper that is open and has no score of theirs. The API decides again.
 */
export function refundableSweepers(info: EditInfo, sweepers: readonly Sweeper[]): Sweeper[] {
  const { superSweeper, sweeperIds } = info.registration
  const held = sweepers.filter((sweeper) => sweeperIds.includes(sweeper.id))
  if (!superSweeper || held.length < 2) return []
  return held.filter(
    (sweeper) => !sweeper.complete && !info.locks.scoredSessionIds.includes(sweeper.id),
  )
}
