import { useState } from 'react'
import { DangerItem } from '../../shared/DangerZone'
import { formatSessionDate } from '../../shared/sessionFormat'
import type { Sweeper } from '../sweepers/types'
import { SweeperRefundDialog } from './SweeperRefundDialog'

interface Props {
  tournamentId: string
  registrationId: string
  bowlerName: string
  /** The sweepers that can be refunded (`refundableSweepers`). */
  sweepers: readonly Sweeper[]
  onDone: (message: string) => void
}

/** One "Danger zone" item per sweeper an admin may refund while keeping the super sweeper. */
export function SweeperRefundItems({
  tournamentId,
  registrationId,
  bowlerName,
  sweepers,
  onDone,
}: Readonly<Props>) {
  const [chosen, setChosen] = useState<Sweeper>()
  return (
    <>
      {sweepers.map((sweeper) => (
        <DangerItem
          key={sweeper.id}
          description={`Refund the ${formatSessionDate(sweeper.date)} sweeper and keep the super sweeper. It saves at once, and drops any unsaved changes above.`}
        >
          <button
            type="button"
            onClick={() => {
              setChosen(sweeper)
            }}
          >
            Refund {formatSessionDate(sweeper.date)} sweeper
          </button>
        </DangerItem>
      ))}
      {chosen && (
        <SweeperRefundDialog
          target={{ tournamentId, registrationId, sweeperId: chosen.id }}
          bowlerName={bowlerName}
          date={chosen.date}
          onDone={onDone}
          onClose={() => {
            setChosen(undefined)
          }}
        />
      )}
    </>
  )
}
