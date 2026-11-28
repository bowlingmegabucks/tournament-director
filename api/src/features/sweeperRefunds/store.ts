/** What one confirmed refund writes. The store rechecks the facts in its transaction. */
export interface SweeperRefundCommand {
  tournamentId: string
  sweeperId: string
  registrationId: string
  bowlerId: string
  entryFee: number
  reason: string
  /** The admin's user id. */
  actorId: string
}

export interface SweeperRefundStore {
  /** `changed` when a fact no longer holds, and nothing was written. */
  apply(command: SweeperRefundCommand): Promise<'saved' | 'changed'>
}

/** Keeps the commands, for tests. `answer` is what every call returns. */
export function createInMemorySweeperRefundStore(answer: 'saved' | 'changed' = 'saved') {
  const commands: SweeperRefundCommand[] = []
  const store: SweeperRefundStore = {
    apply(command) {
      commands.push(command)
      return Promise.resolve(answer)
    },
  }
  return { store, commands }
}
