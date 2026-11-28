import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from '../../mocks/server'
import { previewSweeperRefund, refundSweeper } from './api'
import type { Preview } from './types'

const target = { tournamentId: 't1', registrationId: 'r1', sweeperId: 's1' }
const path = '*/v1/tournaments/t1/registrations/r1/sweeper-refunds/s1'

const preview: Preview = {
  bowlerName: 'Maria Gonzalez',
  sweeper: { id: 's1', date: '2026-11-28T18:00:00' },
  entryFee: 40,
  entriesBefore: 10,
  entriesAfter: 9,
  cashSpotsBefore: 2,
  cashSpotsAfter: 1,
}

describe('previewSweeperRefund', () => {
  it('returns a preview that has every field', async () => {
    server.use(http.get(path, () => HttpResponse.json({ preview })))

    await expect(previewSweeperRefund(target)).resolves.toEqual(preview)
  })

  it.each([
    ['a sweeper id', { sweeper: { date: preview.sweeper.date } }],
    ['a sweeper date', { sweeper: { id: 's1' } }],
    ['a bowler name', { bowlerName: undefined }],
    ['an entry fee', { entryFee: '40' }],
    ['the entries before', { entriesBefore: undefined }],
    ['the entries after', { entriesAfter: undefined }],
    ['the cash spots before', { cashSpotsBefore: undefined }],
    ['the cash spots after', { cashSpotsAfter: undefined }],
  ])('rejects a preview without %s', async (_name, over) => {
    server.use(http.get(path, () => HttpResponse.json({ preview: { ...preview, ...over } })))

    await expect(previewSweeperRefund(target)).rejects.toThrow(
      'Failed to check the refund (unexpected response)',
    )
  })
})

describe('refundSweeper', () => {
  it('sends the reason as JSON', async () => {
    const sent: { type: string | null; body: unknown }[] = []
    server.use(
      http.post(path, async ({ request }) => {
        sent.push({ type: request.headers.get('content-type'), body: await request.json() })
        return new HttpResponse(null, { status: 204 })
      }),
    )

    await refundSweeper(target, 'Ill')

    expect(sent).toEqual([{ type: 'application/json', body: { reason: 'Ill' } }])
  })
})
