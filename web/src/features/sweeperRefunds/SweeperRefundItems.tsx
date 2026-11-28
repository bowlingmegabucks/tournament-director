import { useState } from 'react'
import danger from '../../shared/Danger.module.css'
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
  /** The edit form has unsaved changes. A refund starts the form over, so it waits for them. */
  dirty: boolean
  onDone: (message: string) => void
}

/** One "Danger zone" item per sweeper an admin may refund while keeping the super sweeper. */
export function SweeperRefundItems({
  tournamentId,
  registrationId,
  bowlerName,
  sweepers,
  dirty,
  onDone,
}: Readonly<Props>) {
  const [chosen, setChosen] = useState<Sweeper>()
  return (
    <>
      {sweepers.map((sweeper) => (
        <DangerItem
          key={sweeper.id}
          description={`Refund the ${formatSessionDate(sweeper.date)} sweeper and keep the super sweeper. ${dirty ? 'Save or undo your changes above first.' : 'It saves at once.'}`}
        >
          <button
            type="button"
            className={danger.trigger}
            disabled={dirty}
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
