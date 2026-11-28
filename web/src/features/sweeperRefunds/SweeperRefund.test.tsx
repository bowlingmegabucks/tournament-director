import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { server } from '../../mocks/server'
import { setMockUser } from '../../mocks/authHandlers'
import {
  createDivision,
  createEditInfo,
  createSettings,
  createSignedInUser,
  createSweeper,
  createTournament,
} from '../../mocks/data'
import { renderApp } from '../../test/renderApp'
import type { Preview } from './types'

const tournament = createTournament({ name: 'Fall Open' })
const division = createDivision({ number: 1, name: 'Open' })
const friday = createSweeper({ date: '2026-11-27T18:00:00', complete: true })
const saturday = createSweeper({ date: '2026-11-28T18:00:00', entryFee: 40 })
const registrationId = '00000000-0000-4000-8000-0000000000bb'
const url = `/tournaments/${tournament.id}/registrations/${registrationId}/edit`
const refundUrl = '/v1/tournaments/:id/registrations/:registrationId/sweeper-refunds/:sweeperId'
const button = /Refund .* sweeper/

const preview: Preview = {
  bowlerName: 'Maria Gonzalez',
  sweeper: { id: saturday.id, date: saturday.date },
  entryFee: 40,
  entriesBefore: 10,
  entriesAfter: 9,
  cashSpotsBefore: 2,
  cashSpotsAfter: 1,
}

const infoOf = (over: Parameters<typeof createEditInfo>[0] = {}) =>
  createEditInfo({
    ...over,
    registration: {
      id: registrationId,
      divisionId: division.id,
      superSweeper: true,
      squadIds: [],
      sweeperIds: [friday.id, saturday.id],
      ...over.registration,
    },
  })

interface Options {
  role?: 'admin' | 'director'
  previewAnswer?: () => Response | Promise<Response>
  saveAnswer?: () => Response | Promise<Response>
}

function serve(options: Options = {}) {
  const sent: unknown[] = []
  let refunded = false
  setMockUser(createSignedInUser({ roles: [options.role ?? 'admin'] }))
  server.use(
    http.get('/v1/tournaments/:id', () => HttpResponse.json({ tournament })),
    http.get('/v1/tournaments/:id/settings', () =>
      HttpResponse.json({ settings: createSettings() }),
    ),
    http.get('/v1/tournaments/:id/divisions', () => HttpResponse.json({ divisions: [division] })),
    http.get('/v1/tournaments/:id/squads', () => HttpResponse.json({ squads: [] })),
    http.get('/v1/tournaments/:id/sweepers', () =>
      HttpResponse.json({ sweepers: [friday, saturday] }),
    ),
    http.get('/v1/tournaments/:id/registrations/:registrationId/edit-info', () =>
      HttpResponse.json(infoOf(refunded ? { registration: { sweeperIds: [friday.id] } } : {})),
    ),
    http.get(refundUrl, () => options.previewAnswer?.() ?? HttpResponse.json({ preview })),
    http.post(refundUrl, async ({ request }) => {
      sent.push(await request.json())
      const answer = await options.saveAnswer?.()
      if (answer) return answer
      refunded = true
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return sent
}

async function openDialog() {
  const user = userEvent.setup()
  renderApp(url)
  await user.click(await screen.findByRole('button', { name: button }))
  return { user, dialog: screen.getByRole('dialog') }
}

describe('refunding a sweeper entry', () => {
  it('shows what changes, needs a reason, saves it, and says so', async () => {
    const sent = serve()
    const { user, dialog } = await openDialog()
    const confirm = within(dialog).getByRole('button', { name: 'Refund entry' })

    expect(await within(dialog).findByText('Sweeper entries: 10 to 9.')).toBeInTheDocument()
    expect(within(dialog).getByText('Sweeper cash spots: 2 to 1.')).toBeInTheDocument()
    expect(confirm).toBeDisabled()

    await user.type(within(dialog).getByLabelText('Reason (required)'), '  Could not bowl ')
    await user.click(confirm)

    expect(await screen.findByText(/Still in the super sweeper\./)).toBeInTheDocument()
    expect(sent).toEqual([{ reason: 'Could not bowl' }])
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: button })).not.toBeInTheDocument()
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says what the button does, and opens again after Cancel', async () => {
    serve()
    const { user, dialog } = await openDialog()

    expect(
      screen.getByText(
        /^Refund the .*2026.* sweeper and keep the super sweeper\. It saves at once\.$/,
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: button }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('lets the success notice be dismissed', async () => {
    serve()
    const { user, dialog } = await openDialog()
    await user.type(await within(dialog).findByLabelText('Reason (required)'), 'Ill')
    await user.click(within(dialog).getByRole('button', { name: 'Refund entry' }))
    await screen.findByText(/Still in the super sweeper\./)

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(screen.queryByText(/Still in the super sweeper\./)).not.toBeInTheDocument()
  })

  it('shows a refusal of the preview and cannot be confirmed', async () => {
    serve({
      previewAnswer: () =>
        HttpResponse.json({ message: 'This sweeper is complete.' }, { status: 409 }),
    })
    const { dialog } = await openDialog()

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This sweeper is complete.')
    expect(within(dialog).getByRole('button', { name: 'Refund entry' })).toBeDisabled()
  })

  it.each([
    [401, 'Sign in to refund this entry.'],
    [403, 'Only an admin can refund a sweeper entry.'],
    [500, 'Failed to refund the entry (500)'],
  ])('keeps the dialog open and says why a %i save failed', async (status, message) => {
    serve({ saveAnswer: () => new HttpResponse(null, { status }) })
    const { user, dialog } = await openDialog()

    await user.type(await within(dialog).findByLabelText('Reason (required)'), 'Ill')
    await user.click(within(dialog).getByRole('button', { name: 'Refund entry' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
  })

  it('is not offered to a director', async () => {
    serve({ role: 'director' })
    renderApp(url)

    expect(await screen.findByRole('button', { name: 'Delete registration' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: button })).not.toBeInTheDocument()
  })

  it.each([
    ['no figures', { preview: { bowlerName: 'Maria Gonzalez', sweeper: preview.sweeper } }],
    ['no sweeper', { preview: { ...preview, sweeper: undefined } }],
    ['a sweeper with no date', { preview: { ...preview, sweeper: { id: saturday.id } } }],
  ])('refuses a preview with %s', async (_name, body) => {
    serve({ previewAnswer: () => HttpResponse.json(body) })
    const { dialog } = await openDialog()

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Failed to check the refund (unexpected response)',
    )
  })

  it('says it is checking until the preview arrives', async () => {
    serve({
      previewAnswer: async () => {
        await delay('infinite')
        return HttpResponse.json({ preview })
      },
    })
    const { dialog } = await openDialog()

    expect(within(dialog).getByRole('status')).toHaveTextContent('Checking what changes…')
    expect(within(dialog).getByRole('button', { name: 'Refund entry' })).toBeDisabled()
  })

  it('stays open on Escape while the save runs', async () => {
    serve({
      saveAnswer: async () => {
        await delay('infinite')
        return new HttpResponse(null, { status: 204 })
      },
    })
    const { user, dialog } = await openDialog()
    const escape = () => fireEvent(dialog, new Event('cancel', { cancelable: true }))

    await user.type(await within(dialog).findByLabelText('Reason (required)'), 'Ill')
    // `fireEvent` returns false when the handler stopped the default.
    expect(escape()).toBe(true)
    await user.click(within(dialog).getByRole('button', { name: 'Refund entry' }))

    expect(await within(dialog).findByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(escape()).toBe(false)
  })

  it('waits for unsaved changes on the form', async () => {
    serve()
    const user = userEvent.setup()
    renderApp(url)
    const refund = await screen.findByRole('button', { name: button })

    await user.click(screen.getByRole('checkbox', { name: /super sweeper/i }))

    expect(refund).toBeDisabled()
    expect(screen.getByText(/Save or undo your changes above first\./)).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: /super sweeper/i }))

    expect(refund).toBeEnabled()
  })
})
