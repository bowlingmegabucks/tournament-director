import { useId, useState, type SyntheticEvent } from 'react'
import { closeDialogOf, showOnMount } from '../../shared/dialogParts'
import dialog from '../../shared/Dialog.module.css'
import { Loading } from '../../shared/Loading'
import { formatSessionDate } from '../../shared/sessionFormat'
import { formatFee } from '../tournaments/format'
import styles from './SweeperRefund.module.css'
import type { RefundTarget } from './types'
import { useRefundSweeper, useSweeperRefundPreview } from './useSweeperRefund'

interface Props {
  target: RefundTarget
  bowlerName: string
  /** The sweeper's date, as stored. */
  date: string
  /** Called after a save, with the sentence for the toast. */
  onDone: (message: string) => void
  onClose: () => void
}

/**
 * Refund one sweeper entry and keep the super sweeper (SWR-07, SWR-08), admin only. Nothing is saved
 * until the admin has seen what changes, said why, and confirmed. No leave guard: the edit page
 * under this dialog already holds the router's one blocker, and the dialog is modal.
 */
export function SweeperRefundDialog({
  target,
  bowlerName,
  date,
  onDone,
  onClose,
}: Readonly<Props>) {
  const titleId = useId()
  const reasonId = useId()
  const preview = useSweeperRefundPreview(target)
  const refund = useRefundSweeper(target)
  const [reason, setReason] = useState('')
  const when = formatSessionDate(date)
  const problem = preview.error ?? refund.error
  const ready = preview.data !== undefined && !preview.error && reason.trim() !== ''

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready || refund.isPending) return
    try {
      await refund.mutateAsync(reason.trim())
      onDone(`${bowlerName} refunded for the ${when} sweeper. Still in the super sweeper.`)
      onClose()
    } catch {
      // The mutation holds the error, and the dialog shows it.
    }
  }

  return (
    <dialog
      ref={showOnMount}
      className={dialog.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        // Escape must not hide a save that is still running.
        if (refund.isPending) event.preventDefault()
      }}
    >
      <form
        className={dialog.content}
        noValidate
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <h2 id={titleId} className={dialog.title}>
          Refund the {when} sweeper for {bowlerName}
        </h2>
        {preview.isPending && <Loading label="Checking what changes…" />}
        {preview.data && (
          <>
            <ul className={styles.list}>
              <li>
                Refund {formatFee(preview.data.entryFee)} outside this system. The app records no
                money.
              </li>
              <li>
                Sweeper entries: {preview.data.entriesBefore} to {preview.data.entriesAfter}.
              </li>
              <li>
                Sweeper cash spots: {preview.data.cashSpotsBefore} to {preview.data.cashSpotsAfter}.
              </li>
              <li>Stays in the super sweeper, with no score for this sweeper.</li>
            </ul>
            <p className={dialog.text}>This cannot be undone.</p>
            <div className={styles.field}>
              <label htmlFor={reasonId}>Reason (required)</label>
              <textarea
                id={reasonId}
                className={styles.reason}
                rows={3}
                maxLength={500}
                required
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value)
                  refund.reset()
                }}
              />
            </div>
          </>
        )}
        {problem && (
          <p role="alert" className={dialog.error}>
            {problem.message}
          </p>
        )}
        <div className={dialog.actions}>
          <button
            type="button"
            className={dialog.secondary}
            disabled={refund.isPending}
            onClick={closeDialogOf}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={dialog.destructive}
            disabled={!ready || refund.isPending}
          >
            {refund.isPending ? 'Saving…' : 'Refund entry'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
