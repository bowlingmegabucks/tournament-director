import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { menuLink, openTournamentsAsAdmin, openTournamentsSignedIn } from './menu'

const wcagAA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const button = 'Refund Sat 10/24/2026 6:00 PM sweeper'

/** Dana Abbott: both sweepers (one complete) and the super sweeper. */
async function openDana(page: Page) {
  await page.getByRole('article').first().getByRole('link').click()
  await menuLink(page, 'Registrations')
  await page.getByRole('link', { name: 'Edit Dana Abbott' }).click()
  await expect(page.getByRole('heading', { name: 'Registration', level: 2 })).toBeVisible()
}

async function openDialog(page: Page) {
  await openTournamentsAsAdmin(page)
  await openDana(page)
  await page.getByRole('button', { name: button }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Sweeper entries: 10 to 9.')).toBeVisible()
  return dialog
}

// SWR-01, SWR-06 to SWR-08.
test('an admin refunds a sweeper and the bowler stays in the super sweeper', async ({ page }) => {
  const dialog = await openDialog(page)
  await expect(dialog.getByRole('button', { name: 'Refund entry' })).toBeDisabled()

  await dialog.getByLabel('Reason (required)').fill('Could not bowl Saturday')
  await dialog.getByRole('button', { name: 'Refund entry' }).click()

  await expect(page.getByText(/Still in the super sweeper/)).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Sat 10\/24\/2026 6:00 PM/ })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Super sweeper' })).toBeChecked()
  await expect(page.getByRole('button', { name: button })).toHaveCount(0)
})

test('Cancel changes nothing', async ({ page }) => {
  const dialog = await openDialog(page)

  await dialog.getByRole('button', { name: 'Cancel' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: /Sat 10\/24\/2026 6:00 PM/ })).toBeChecked()
})

test('a director is not offered the refund (SWR-01)', async ({ page }) => {
  await openTournamentsSignedIn(page)
  await openDana(page)

  await expect(page.getByRole('button', { name: 'Delete registration' })).toBeVisible()
  await expect(page.getByRole('button', { name: button })).toHaveCount(0)
})

for (const colorScheme of ['dark', 'light'] as const) {
  test(`the refund dialog has no WCAG 2.2 AA violations in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await openDialog(page)

    const { violations } = await new AxeBuilder({ page }).withTags(wcagAA).analyze()
    expect(violations).toEqual([])
  })
}

test('the refund dialog does not scroll sideways at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const dialog = await openDialog(page)

  expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
})
