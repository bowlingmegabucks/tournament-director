import { FieldErrorsError, HttpError } from '../../shared/errors.ts'
import type { LaneRepository } from '../lanes/repository.ts'
import type { PayoutStore } from '../payouts/store.ts'
import type { RegistrationWriter } from '../registrations/writer.ts'
import { requireRatios } from '../results/resultHelpers.ts'
import type { ScoreRepository } from '../scores/repository.ts'
import type { SweeperRepository } from '../sweepers/repository.ts'
import type { TournamentRepository } from '../tournaments/repository.ts'
import type { SweeperRefundCommand } from './store.ts'
import type { Preview } from './types.ts'

export interface SweeperRefundDeps {
  tournaments: TournamentRepository
  sweepers: SweeperRepository
  lanes: LaneRepository
  scores: ScoreRepository
  payouts: PayoutStore
  writer: RegistrationWriter
}

export interface Request {
  tournamentId: string
  sweeperId: string
  registrationId: string
}

export const messages = {
  tournament: 'This tournament is complete, so its entries cannot change.',
  sweeper: 'This sweeper is complete, so its entries cannot change.',
  superSweeper: 'This bowler is not in the super sweeper. Remove the sweeper on the registration.',
  onlySweeper: 'This is their only sweeper, so they cannot stay in the super sweeper.',
  scores: 'This bowler has a score in this sweeper, so it cannot be refunded.',
  payout: 'This bowler has a payout for this sweeper. Remove it first.',
}

/** RES-24, as `workOutSweeper` counts it: `max(floor(N / ratio), 1)`, never more than `N`. */
export const cashSpots = (entries: number, ratio: number) =>
  Math.min(Math.max(Math.floor(entries / ratio), 1), entries)

export interface Planned {
  preview: Preview
  command: Omit<SweeperRefundCommand, 'actorId' | 'reason'>
}

/**
 * Check one refund (SWR-02 to SWR-06) and work out what it would change (SWR-07). Throws 404 for an
 * unknown tournament, sweeper, or entry, and 409 with `errors` for a refusal.
 */
export async function planSweeperRefund(
  deps: SweeperRefundDeps,
  { tournamentId, sweeperId, registrationId }: Request,
): Promise<Planned> {
  const settings = await deps.tournaments.getSettings(tournamentId)
  if (!settings) throw new HttpError(404, 'Tournament not found')
  const [sweepers, detail, facts, records] = await Promise.all([
    deps.sweepers.listByTournament(tournamentId),
    deps.writer.getDetail(registrationId),
    deps.writer.getDeskDeleteFacts(registrationId, tournamentId),
    deps.payouts.list(tournamentId),
  ])
  const sweeper = sweepers.find((item) => item.id === sweeperId)
  if (!sweeper) throw new HttpError(404, 'Sweeper not found')
  if (detail?.tournamentId !== tournamentId || !facts || !detail.sessionIds.includes(sweeperId)) {
    throw new HttpError(404, 'This bowler is not entered in this sweeper')
  }

  const [entries, scores] = await Promise.all([
    deps.lanes.listEntries(sweeperId),
    deps.scores.listScores(sweeperId),
  ])
  const errors: Record<string, string> = {}
  if (settings.completed) errors.tournament = messages.tournament
  if (sweeper.complete) errors.sweeper = messages.sweeper
  if (!detail.superSweeper) errors.superSweeper = messages.superSweeper
  // The super sweeper finds its bowlers through their sweeper entries, so one must stay.
  else if (!sweepers.some((item) => item.id !== sweeperId && detail.sessionIds.includes(item.id))) {
    errors.onlySweeper = messages.onlySweeper
  }
  if (scores.some((row) => row.bowlerId === detail.bowlerId && row.score > 0)) {
    errors.scores = messages.scores
  }
  const paid = records.some(
    (record) =>
      record.source === 'sweeper' &&
      record.eventId === sweeperId &&
      record.registrationId === registrationId,
  )
  if (paid) errors.payout = messages.payout
  const first = Object.values(errors)[0]
  if (first !== undefined) throw new FieldErrorsError(409, first, errors)

  requireRatios("This sweeper's", { cash: sweeper.cashRatio })
  const before = entries.length
  const after = before - 1
  return {
    preview: {
      bowlerName: facts.bowlerName,
      sweeper: { id: sweeper.id, date: sweeper.date },
      entryFee: sweeper.entryFee,
      entriesBefore: before,
      entriesAfter: after,
      cashSpotsBefore: cashSpots(before, sweeper.cashRatio),
      cashSpotsAfter: cashSpots(after, sweeper.cashRatio),
    },
    command: {
      tournamentId,
      sweeperId,
      registrationId,
      bowlerId: detail.bowlerId,
      entryFee: sweeper.entryFee,
    },
  }
}
