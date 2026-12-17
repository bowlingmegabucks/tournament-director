import { useQuery } from '@tanstack/react-query'
import { retryUnlessNotFound, tournamentKeys } from '../../shared/tournamentQuery'
import { fetchAgeReport } from './api'

export const reportKeys = {
  age: (tournamentId: string) =>
    [...tournamentKeys.detail(tournamentId), 'reports', 'age'] as const,
}

export function useAgeReport(tournamentId: string) {
  return useQuery({
    queryKey: reportKeys.age(tournamentId),
    queryFn: () => fetchAgeReport(tournamentId),
    retry: retryUnlessNotFound,
  })
}
