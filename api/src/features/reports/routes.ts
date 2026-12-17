import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../../shared/errors.ts'
import { buildAgeBreakdown } from './ageBreakdown.ts'
import type { ReportStore } from './store.ts'

const params = z.object({ id: z.uuid() })

/**
 * Mounted at `/v1/tournaments/:id/reports`, open to any signed-in user (AGE-06). Web only, not part
 * of the vendor contract (D-09). The answers are counts: no name and no date of birth leaves here.
 */
export function createReportRouter(reports: ReportStore): Router {
  const router = Router({ mergeParams: true })

  router.get('/age', async (req, res) => {
    const { id } = params.parse(req.params)
    const found = await reports.ageFacts(id)
    if (!found) throw new HttpError(404, 'Tournament not found')
    res.json(buildAgeBreakdown(found.facts, found.startDate))
  })

  return router
}
