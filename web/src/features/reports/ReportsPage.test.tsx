import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { focusManager } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { setMockUser } from '../../mocks/authHandlers'
import { createSignedInUser, createTournament } from '../../mocks/data'
import { server } from '../../mocks/server'
import { renderApp } from '../../test/renderApp'
import type { AgeReport } from './types'

const download = vi.hoisted(() => vi.fn())
vi.mock('./exportXlsx', () => ({ downloadAgeSheet: download }))

const tournament = createTournament({ name: 'Spring Open' })
const report: AgeReport = {
  asOf: '2026-10-23',
  rows: [
    { age: 17, bowlers: 2, squadEntries: 3, sweeperEntries: 1 },
    { age: 42, bowlers: 5, squadEntries: 9, sweeperEntries: 4 },
    { age: null, bowlers: 1, squadEntries: 1, sweeperEntries: 0 },
  ],
  total: { bowlers: 8, squadEntries: 13, sweeperEntries: 5 },
}

function serve(answer: () => Response = () => HttpResponse.json(report)) {
  server.use(
    http.get('/v1/tournaments/:id', () => HttpResponse.json({ tournament })),
    http.get(`/v1/tournaments/${tournament.id}/reports/age`, answer),
  )
}

const open = () => renderApp(`/tournaments/${tournament.id}/reports`)

beforeEach(() => {
  download.mockReset()
  download.mockResolvedValue(undefined)
})

/** What coming back to the tab does: every stale read runs again. */
function returnToTab() {
  focusManager.setFocused(false)
  focusManager.setFocused(true)
}

afterEach(() => {
  focusManager.setFocused(undefined)
})

describe('the Reports page (AGE-01 to AGE-08)', () => {
  it.each(['scoreKeeper', 'director', 'admin'])('opens for a %s (AGE-06)', async (role) => {
    setMockUser(createSignedInUser({ roles: [role] }))
    serve()

    open()

    expect(await screen.findByRole('heading', { name: 'Reports', level: 1 })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Reports' })).toBeVisible()
  })

  it('opens for a signed-in user with no role (AGE-06)', async () => {
    setMockUser(createSignedInUser({ roles: [], permissions: [] }))
    serve()

    open()

    expect(await screen.findByRole('table')).toBeVisible()
  })

  it('shows the table, the date ages count on, and the totals (AGE-02, AGE-04)', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()

    open()

    const table = await screen.findByRole('table', { name: 'Bowlers and entries by age' })
    expect(screen.getByText(/Ages as of 10\/23\/2026/)).toBeVisible()
    const rows = within(table).getAllByRole('row')
    expect(rows.map((row) => row.textContent)).toEqual([
      'AgeBowlersSquad entriesSweeper entries',
      '17231',
      '42594',
      'No birth date110',
      'Total8135',
    ])
  })

  it('sends the sheet of this tournament to the Excel download (AGE-08)', async () => {
    const user = userEvent.setup()
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()

    await user.click(await screen.findByRole('button', { name: 'Download Excel file' }))

    await waitFor(() => {
      expect(download).toHaveBeenCalledWith(report, 'Spring Open')
    })
  })

  it('says so when the Excel file cannot be made (AGE-08)', async () => {
    const user = userEvent.setup()
    download.mockRejectedValue(new Error('boom'))
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()

    await user.click(await screen.findByRole('button', { name: 'Download Excel file' }))

    expect(await screen.findByText('The Excel file could not be made. Try again.')).toBeVisible()
  })

  it('clears the old message when the download is tried again (AGE-08)', async () => {
    const user = userEvent.setup()
    download.mockRejectedValueOnce(new Error('boom'))
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()
    const button = await screen.findByRole('button', { name: 'Download Excel file' })
    await user.click(button)
    await screen.findByText('The Excel file could not be made. Try again.')

    await user.click(button)

    expect(
      screen.queryByText('The Excel file could not be made. Try again.'),
    ).not.toBeInTheDocument()
  })

  it('lets the user dismiss the download message', async () => {
    const user = userEvent.setup()
    download.mockRejectedValue(new Error('boom'))
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()
    await user.click(await screen.findByRole('button', { name: 'Download Excel file' }))

    await user.click(await screen.findByRole('button', { name: 'Dismiss' }))

    expect(
      screen.queryByText('The Excel file could not be made. Try again.'),
    ).not.toBeInTheDocument()
  })

  it('shows that the report is loading', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    server.use(
      http.get('/v1/tournaments/:id', () => HttpResponse.json({ tournament })),
      http.get(`/v1/tournaments/${tournament.id}/reports/age`, async () => {
        await delay('infinite')
        return HttpResponse.json(report)
      }),
    )

    open()

    expect(await screen.findByText('Loading report…')).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('prints the page (AGE-07)', async () => {
    const user = userEvent.setup()
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()

    await user.click(await screen.findByRole('button', { name: 'Print' }))

    expect(print).toHaveBeenCalledOnce()
    print.mockRestore()
  })

  it('says so when no one has registered, with no buttons to press', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve(() =>
      HttpResponse.json({
        asOf: '2026-10-23',
        rows: [],
        total: { bowlers: 0, squadEntries: 0, sweeperEntries: 0 },
      }),
    )

    open()

    expect(await screen.findByText(/No one has registered yet/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument()
  })

  it('shows an error with a retry when the report fails', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve(() => HttpResponse.json({ message: 'down' }, { status: 500 }))

    open()

    // The page asks twice before it gives up (D-51), so the alert takes a moment.
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent(
      'Failed to load the age report (500)',
    )
    serve()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('table')).toBeVisible()
  })

  it('keeps the report on screen when a reload fails', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()
    await screen.findByRole('table')
    let reloads = 0
    serve(() => {
      reloads += 1
      return HttpResponse.json({ message: 'down' }, { status: 500 })
    })

    returnToTab()

    // The page asks twice before it gives up (D-51).
    await waitFor(() => expect(reloads).toBe(2), { timeout: 4000 })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(screen.getByRole('table')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Print' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('drops the report and its buttons when a reload finds no tournament', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve()
    open()
    await screen.findByRole('table')
    serve(() => HttpResponse.json({ message: 'Tournament not found' }, { status: 404 }))

    returnToTab()

    expect(
      await screen.findByText('This tournament does not exist. It may have been removed.'),
    ).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument()
  })

  it('says so when the tournament is gone by the time the report is read', async () => {
    setMockUser(createSignedInUser({ roles: ['director'] }))
    serve(() => HttpResponse.json({ message: 'Tournament not found' }, { status: 404 }))

    open()

    expect(
      await screen.findByText('This tournament does not exist. It may have been removed.'),
    ).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('sends a signed-out visitor to sign in (AGE-06)', async () => {
    setMockUser(null)
    serve()

    open()

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
