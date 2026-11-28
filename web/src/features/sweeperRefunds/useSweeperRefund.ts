import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tournamentKeys } from '../../shared/tournamentQuery'
import { previewSweeperRefund, refundSweeper } from './api'
import type { RefundTarget } from './types'

const previewSegment = 'sweeper-refund-preview'

/** The preview, read fresh each time the dialog opens. */
export function useSweeperRefundPreview(target: RefundTarget) {
  return useQuery({
    queryKey: [
      ...tournamentKeys.detail(target.tournamentId),
      previewSegment,
      target.registrationId,
      target.sweeperId,
    ],
    queryFn: () => previewSweeperRefund(target),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/** Save the refund, then refresh everything under the tournament, the edit read included. */
export function useRefundSweeper(target: RefundTarget) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (reason: string) => refundSweeper(target, reason),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: tournamentKeys.detail(target.tournamentId),
        predicate: (query) => !query.queryKey.includes(previewSegment),
      }),
  })
}
