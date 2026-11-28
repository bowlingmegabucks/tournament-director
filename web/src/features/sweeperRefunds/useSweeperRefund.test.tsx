import { afterEach, describe, expect, it } from 'vitest'
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { server } from '../../mocks/server'
import { tournamentKeys } from '../../shared/tournamentQuery'
import { useRefundSweeper, useSweeperRefundPreview } from './useSweeperRefund'

const target = { tournamentId: 't1', registrationId: 'r1', sweeperId: 's1' }
const path = '*/v1/tournaments/t1/registrations/r1/sweeper-refunds/s1'

function setup() {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, wrapper }
}

afterEach(() => {
  focusManager.setFocused(undefined)
  onlineManager.setOnline(true)
})

describe('useSweeperRefundPreview', () => {
  it('keys the read by tournament, registration, and sweeper, and does not repeat it on its own', async () => {
    let reads = 0
    server.use(
      http.get(path, () => {
        reads += 1
        return HttpResponse.json({
          preview: {
            bowlerName: 'Maria Gonzalez',
            sweeper: { id: 's1', date: '2026-11-28T18:00:00' },
            entryFee: 40,
            entriesBefore: 10,
            entriesAfter: 9,
            cashSpotsBefore: 2,
            cashSpotsAfter: 1,
          },
        })
      }),
    )
    const { client, wrapper } = setup()
    const { result } = renderHook(() => useSweeperRefundPreview(target), { wrapper })
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(client.getQueryCache().getAll()[0]?.queryKey).toEqual([
      ...tournamentKeys.detail('t1'),
      'sweeper-refund-preview',
      'r1',
      's1',
    ])
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
      onlineManager.setOnline(false)
      onlineManager.setOnline(true)
      // Long enough for a second read to reach the mock, if one started.
      await delay(50)
    })
    expect(reads).toBe(1)
  })
})

describe('useRefundSweeper', () => {
  it('refreshes this tournament only, and leaves the preview alone', async () => {
    server.use(http.post(path, () => new HttpResponse(null, { status: 204 })))
    const { client, wrapper } = setup()
    const mine = [...tournamentKeys.detail('t1'), 'registrations']
    const previewKey = [...tournamentKeys.detail('t1'), 'sweeper-refund-preview', 'r1', 's1']
    const other = [...tournamentKeys.detail('t2'), 'registrations']
    for (const key of [mine, previewKey, other]) client.setQueryData(key, {})
    const { result } = renderHook(() => useRefundSweeper(target), { wrapper })

    await act(() => result.current.mutateAsync('Ill'))

    const stale = (key: string[]) => client.getQueryState(key)?.isInvalidated
    expect(stale(mine)).toBe(true)
    expect(stale(previewKey)).toBe(false)
    expect(stale(other)).toBe(false)
  })
})
