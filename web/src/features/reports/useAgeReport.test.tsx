import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { http, HttpResponse } from 'msw'
import { server } from '../../mocks/server'
import { tournamentKeys } from '../../shared/tournamentQuery'
import { useAgeReport } from './useAgeReport'

const tournamentId = '11111111-1111-4111-8111-111111111111'

/** Answer every read with `status`, and count the reads. */
function failWith(status: number) {
  const reads = { count: 0 }
  server.use(
    http.get(`/v1/tournaments/${tournamentId}/reports/age`, () => {
      reads.count += 1
      return new HttpResponse(null, { status })
    }),
  )
  return reads
}

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, ...renderHook(() => useAgeReport(tournamentId), { wrapper }) }
}

describe('useAgeReport', () => {
  it('tries a failed read once more', async () => {
    const reads = failWith(500)

    const { result } = setup()

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(reads.count).toBe(2)
  })

  it('does not retry a missing tournament', async () => {
    const reads = failWith(404)

    const { result } = setup()

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(reads.count).toBe(1)
  })

  it('keeps the report under its tournament, so a change there reads it again', () => {
    const { client } = setup()

    expect(
      client.getQueryCache().findAll({ queryKey: tournamentKeys.detail(tournamentId) }),
    ).toHaveLength(1)
  })
})
