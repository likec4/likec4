import { type FrameLocator, type Page, expect, test } from '@playwright/test'
import { TIMEOUT_CANVAS } from '../helpers/timeouts'

const EMBED_URL = '/project/e2e/embed/index/'

async function openPageWithIframe(page: Page, iframeAttributes: string): Promise<FrameLocator> {
  await page.route('**/host-page', route =>
    route.fulfill({
      contentType: 'text/html',
      body: `<iframe src="${EMBED_URL}" width="600" height="400" ${iframeAttributes}></iframe>`,
    }))
  await page.goto('/host-page')
  const embed = page.frameLocator('iframe')
  await expect(embed.locator('.react-flow__node').first()).toBeVisible({ timeout: TIMEOUT_CANVAS })
  return embed
}

const isFullscreen = (page: Page) => page.evaluate(() => document.fullscreenElement !== null)

test('embedded view can be opened in full screen and closed again (#3101)', async ({ page }) => {
  const embed = await openPageWithIframe(page, 'allow="fullscreen"')
  const viewport = embed.locator('.react-flow__viewport')
  await page.locator('iframe').hover()
  const embeddedTransform = await viewport.getAttribute('style')

  await embed.getByRole('button', { name: 'View full screen' }).click()
  await expect.poll(() => isFullscreen(page)).toBe(true)
  await expect(viewport).not.toHaveAttribute('style', embeddedTransform!)

  const fullSize = /scale\(1\)/
  await expect(viewport).toHaveAttribute('style', fullSize)
  await embed.getByRole('button', { name: 'Zoom In' }).click()
  await expect(viewport).not.toHaveAttribute('style', fullSize)
  await embed.getByRole('button', { name: 'Fit View' }).click()
  await expect(viewport).toHaveAttribute('style', fullSize)

  await embed.getByRole('button', { name: 'Exit full screen' }).click()
  await expect.poll(() => isFullscreen(page)).toBe(false)
  await expect(viewport).toHaveAttribute('style', embeddedTransform!)
})

test('embedded view has no full screen button when the page does not allow it', async ({ page }) => {
  const embed = await openPageWithIframe(page, `allow="fullscreen 'none'"`)
  await page.locator('iframe').hover()
  await expect(embed.getByRole('button', { name: 'View full screen' })).toHaveCount(0)
})
