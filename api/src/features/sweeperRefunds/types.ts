import { z } from 'zod'
import { localDateTimeSchema } from '../../shared/sessions.ts'

/**
 * An admin refunds one sweeper entry and keeps the bowler in the super sweeper (SWR-01 to SWR-10).
 * `web/src/features/sweeperRefunds/types.ts` expects these shapes. Change both together. Web only.
 */

export const refundRequestSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(1, 'Enter why the entry is being refunded.')
    .max(500, 'Reason must be 500 characters or fewer.'),
})

export const previewSchema = z.object({
  bowlerName: z.string(),
  sweeper: z.object({ id: z.uuid(), date: localDateTimeSchema }),
  /** The sweeper's fee, in dollars. The app records no money: the refund is paid outside it. */
  entryFee: z.number().nonnegative(),
  entriesBefore: z.number().int().nonnegative(),
  entriesAfter: z.number().int().nonnegative(),
  cashSpotsBefore: z.number().int().nonnegative(),
  cashSpotsAfter: z.number().int().nonnegative(),
})

export type Preview = z.infer<typeof previewSchema>
