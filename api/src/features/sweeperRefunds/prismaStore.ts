import { randomUUID } from 'node:crypto'
import { withDatabaseErrors, type PrismaClient } from '../../shared/database.ts'
import type { Logger } from '../../shared/logger.ts'
import { withRetry } from '../../shared/serializableRetry.ts'
import type { SweeperRefundCommand, SweeperRefundStore } from './store.ts'

type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0]

/** `Squads.SquadType`: a sweeper is 1. */
const SWEEPER = 1

/** The sweepers the registration holds, if every fact the plan read still holds; else `null`. */
async function heldIfStillAllowed(tx: Tx, command: SweeperRefundCommand): Promise<string[] | null> {
  const { tournamentId, sweeperId, registrationId, bowlerId } = command
  const tournament = await tx.tournament.findUnique({
    where: { id: tournamentId },
    select: { completed: true },
  })
  if (tournament?.completed !== false) return null
  const sweeper = await tx.squad.findFirst({
    where: { id: sweeperId, tournamentId, squadType: SWEEPER, complete: false },
    select: { id: true },
  })
  if (!sweeper) return null
  const registration = await tx.registration.findUnique({
    where: { id: registrationId },
    select: { superSweeper: true, squads: { select: { squadId: true, squad: true } } },
  })
  if (!registration?.superSweeper) return null
  const held = registration.squads
    .filter((row) => row.squad.squadType === SWEEPER && row.squad.tournamentId === tournamentId)
    .map((row) => row.squadId)
    .sort((a, b) => a.localeCompare(b))
  if (!held.includes(sweeperId) || held.length < 2) return null
  const scored = await tx.squadScore.findFirst({
    where: { bowlerId, squadId: sweeperId, score: { gt: 0 } },
    select: { game: true },
  })
  if (scored) return null
  const payout = await tx.payout.findFirst({
    where: { tournamentId, registrationId, source: 'sweeper', eventId: sweeperId },
    select: { id: true },
  })
  return payout ? null : held
}

/** The entry goes, `Registrations.SuperSweeper` stays, and the audit row says why (SWR-06, SWR-08). */
async function write(tx: Tx, command: SweeperRefundCommand, held: string[]): Promise<void> {
  const { sweeperId, registrationId, bowlerId } = command
  await tx.squadScore.deleteMany({ where: { bowlerId, squadId: sweeperId } })
  await tx.sessionDnf.deleteMany({ where: { sessionId: sweeperId, registrationId } })
  await tx.squadRegistration.deleteMany({ where: { registrationId, squadId: sweeperId } })
  await tx.adminOverride.create({
    data: {
      id: randomUUID(),
      createdAtUtc: new Date(),
      actorId: command.actorId,
      action: 'sweeperRefund',
      tournamentId: command.tournamentId,
      registrationId,
      squadId: sweeperId,
      reason: command.reason,
      beforeState: JSON.stringify({ superSweeper: true, sweeperIds: held }),
      afterState: JSON.stringify({
        superSweeper: true,
        sweeperIds: held.filter((id) => id !== sweeperId),
        refundedEntryFee: command.entryFee,
      }),
    },
  })
}

/** One serializable transaction, so a score or payout saved since the preview is seen. */
export function createPrismaSweeperRefundStore(
  client: PrismaClient,
  logger: Logger,
): SweeperRefundStore {
  return {
    apply: (command) =>
      withDatabaseErrors(logger, () =>
        withRetry(() =>
          client.$transaction(
            async (tx) => {
              const held = await heldIfStillAllowed(tx, command)
              if (!held) return 'changed' as const
              await write(tx, command, held)
              return 'saved' as const
            },
            { isolationLevel: 'Serializable' },
          ),
        ),
      ),
  }
}
