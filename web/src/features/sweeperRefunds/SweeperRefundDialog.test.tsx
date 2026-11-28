import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { server } from '../../mocks/server'
import { SweeperRefundDialog } from './SweeperRefundDialog'

const target = { tournamentId: 't1', registrationId: 'r1', sweeperId: 's1' }
const path = '*/v1/tournaments/t1/registrations/r1/sweeper-refunds/s1'
const date = '2026-11-28T18:00:00'

/** The dialog alone, so a test sees what it asks of the page that opened it. */
async function open(save: () => Response | Promise<Response>) {
  let saves = 0
  server.use(
    http.get(path, () =>
      HttpResponse.json({
        preview: {
          bowlerName: 'Maria Gonzalez',
          sweeper: { id: 's1', date },
          entryFee: 40,
          entriesBefore: 10,
          entriesAfter: 9,
          cashSpotsBefore: 2,
          cashSpotsAfter: 1,
        },
      }),
    ),
    http.post(path, () => {
      saves += 1
      return save()
    }),
  )
  const onDone = vi.fn()
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SweeperRefundDialog
        target={target}
        bowlerName="Maria Gonzalez"
        date={date}
        onDone={onDone}
        onClose={onClose}
      />
    </QueryClientProvider>,
  )
  const reason = await screen.findByLabelText('Reason (required)')
  const confirm = screen.getByRole('button', { name: 'Refund entry' })
  const form = confirm.closest('form')
  if (!form) throw new Error('The confirm button has no form')
  return { user: userEvent.setup(), reason, confirm, form, onDone, onClose, saves: () => saves }
}

const saved = () => new HttpResponse(null, { status: 204 })

describe('SweeperRefundDialog', () => {
  it('sends nothing for a blank reason, however the form is submitted', async () => {
    const { user, reason, confirm, form, onDone, saves } = await open(saved)

    await user.type(reason, '   ')

    expect(confirm).toBeDisabled()
    // `fireEvent` returns false when the handler stopped the page from reloading.
    expect(fireEvent.submit(form)).toBe(false)
    await delay(50)
    expect(saves()).toBe(0)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('saves once when submitted again while the save runs', async () => {
    const { user, reason, form, saves } = await open(async () => {
      await delay('infinite')
      return saved()
    })

    await user.type(reason, 'Ill')
    fireEvent.submit(form)
    await screen.findByRole('button', { name: 'Saving…' })
    fireEvent.submit(form)
    await delay(50)

    expect(saves()).toBe(1)
  })

  it('reports the save and asks to be closed', async () => {
    const { user, reason, confirm, onDone, onClose } = await open(saved)

    await user.type(reason, 'Ill')
    await user.click(confirm)

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
    expect(onDone).toHaveBeenCalledWith(expect.stringContaining('Still in the super sweeper.'))
  })

  it('drops the last failure once the reason changes', async () => {
    const { user, reason, confirm, onClose } = await open(
      () => new HttpResponse(null, { status: 500 }),
    )

    await user.type(reason, 'Ill')
    await user.click(confirm)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await user.type(reason, '!')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
