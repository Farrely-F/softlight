import { expect, test } from '@playwright/test'

test('landing → sample → preset → export preview', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: /Good light, without the guesswork/i })).toBeVisible()
  await page.getByRole('button', { name: 'Try the sample Coast photo' }).click()

  // The editor is lazy-loaded and starts on the guided picks.
  const preset = page.getByRole('button', { name: /Clean Slate/ })
  await expect(preset).toBeVisible({ timeout: 10_000 })
  await preset.click()

  const canvas = page.locator('canvas').first()
  await expect(canvas).toBeVisible()
  const size = await canvas.evaluate((element) => {
    const node = element as HTMLCanvasElement
    return { width: node.width, height: node.height }
  })
  expect(size.width).toBeGreaterThan(0)
  expect(size.height).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('button', { name: 'Render preview' }).click()
  await expect(page.getByAltText('Exported preview')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('dialog')).toContainText(/\d+ × \d+/)
})
