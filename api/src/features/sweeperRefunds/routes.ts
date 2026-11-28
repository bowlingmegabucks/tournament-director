import { Router } from 'express'
import { z } from 'zod'
import { callerOf } from '../../shared/auth/caller.ts'
import { FieldErrorsError, HttpError } from '../../shared/errors.ts'
import { jsonBodyUpTo } from '../../shared/jsonBody.ts'
import type { Logger } from '../../shared/logger.ts'
import { requestLogger } from '../../shared/requestLogging.ts'
import { planSweeperRefund, type SweeperRefundDeps } from './plan.ts'
import type { SweeperRefundStore } from './store.ts'
import { refundRequestSchema } from './types.ts'

const params = z.object({ id: z.uuid(), registrationId: z.uuid(), sweeperId: z.uuid() })

const jsonBody = jsonBodyUpTo('10kb')

export const changedMessage = 'This changed since you reviewed it. Check it again.'

export interface SweeperRefundHooks {
  /** After a save: drop cached pages, then tell the screens. */
  saved(change: { tournamentId: string; sweeperId: string }): void
}

/**
 * Mounted at `/v1/tournaments/:id/registrations/:registrationId/sweeper-refunds`, behind
 * `entries.override` (SWR-01). Web only. `GET /:sweeperId` previews, `POST /:sweeperId` saves.
 */
export function createSweeperRefundRouter(
  deps: SweeperRefundDeps,
  store: SweeperRefundStore,
  hooks: SweeperRefundHooks,
  logger: Logger,
): Router {
  const router = Router({ mergeParams: true })

  router.get('/:sweeperId', async (req, res) => {
    const { id, registrationId, sweeperId } = params.parse(req.params)
    const { preview } = await planSweeperRefund(deps, {
      tournamentId: id,
      sweeperId,
      registrationId,
    })
    res.json({ preview })
  })

  router.post('/:sweeperId', jsonBody, async (req, res) => {
    const { id, registrationId, sweeperId } = params.parse(req.params)
    const body = refundRequestSchema.safeParse(req.body)
    if (!body.success) {
      const message = body.error.issues[0]?.message ?? 'Invalid request'
      throw new FieldErrorsError(400, message, { reason: message })
    }
    const actorId = callerOf(res).user?.id
    // `entries.override` is never an API key permission, so there is always a user.
    if (!actorId) throw new HttpError(403, 'You do not have permission to do this.')
    const { command } = await planSweeperRefund(deps, {
      tournamentId: id,
      sweeperId,
      registrationId,
    })
    if ((await store.apply({ ...command, actorId, reason: body.data.reason })) === 'changed') {
      throw new HttpError(409, changedMessage)
    }
    // Ids only: the reason is free text, so it stays in the audit table.
    requestLogger(res, logger).info(
      { actorId, tournamentId: id, sweeperId, registrationId },
      'Sweeper entry refunded, super sweeper kept',
    )
    // The refund is stored. A failed notice must not report it as a failed save.
    try {
      hooks.saved({ tournamentId: id, sweeperId })
    } catch (err) {
      requestLogger(res, logger).warn(
        { err, tournamentId: id, sweeperId },
        'Could not publish a sweeper refund',
      )
    }
    res.status(204).end()
  })

  return router
}
