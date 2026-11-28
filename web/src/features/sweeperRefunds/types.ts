/** The API's shapes (`api/src/features/sweeperRefunds/types.ts`). Change both together. */
export interface Preview {
  bowlerName: string
  sweeper: { id: string; date: string }
  entryFee: number
  entriesBefore: number
  entriesAfter: number
  cashSpotsBefore: number
  cashSpotsAfter: number
}

export interface RefundTarget {
  tournamentId: string
  registrationId: string
  sweeperId: string
}
