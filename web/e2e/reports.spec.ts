import { expect, test } from '@playwright/test'
import { menuLink, openTournamentsSignedIn } from './menu'

test('a printed report uses the whole page, black on white in dark mode (AGE-07)', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await openTournamentsSignedIn(page)
  await page.getByRole('article').first().getByRole('link').click()
  await menuLink(page, 'Reports')
  const table = page.getByRole('table', { name: 'Bowlers and entries by age' })
  await expect(table).toBeVisible()

  // Letter paper is wider than the 40rem where the sidebar gets its own column.
  await page.setViewportSize({ width: 720, height: 960 })
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' })

  const box = await table.boundingBox()
  expect(box?.width).toBeGreaterThan(600)
  await expect(page.getByRole('button', { name: 'Print' })).toBeHidden()
  const heading = page.getByRole('heading', { name: 'Reports', level: 1 })
  await expect(heading).toHaveCSS('color', 'rgb(0, 0, 0)')
  await expect(table.getByRole('cell').first()).toHaveCSS('color', 'rgb(0, 0, 0)')
})
