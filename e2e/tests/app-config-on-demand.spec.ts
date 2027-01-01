import { type Page, expect, test } from '@playwright/test'
import { canvas } from '../helpers/selectors'
import { TIMEOUT_CANVAS } from '../helpers/timeouts'

/**
 * Parts of the built site that are loaded on first use. They must not get back to the first load,
 * and must work after they are loaded. The site is the one of app-config-customization.spec.ts.
 */
const SITE = 'http://127.0.0.1:5176'

/** Chunks of these parts */
const ON_DEMAND =
  /\/(SearchResults|likec4-search|ElementDetails|RelationshipsBrowser|RelationshipDetails|EditorPanel|ComparePanel|code-highlight)-[^/]+\.js$/

/** Names of the requested chunks that are loaded on demand */
function trackOnDemand(page: Page): Set<string> {
  const requested = new Set<string>()
  page.on('request', request => {
    const name = ON_DEMAND.exec(new URL(request.url()).pathname)?.[1]
    if (name) {
      requested.add(name)
    }
  })
  return requested
}

test.describe('Static site: parts loaded on demand', () => {
  let requested: Set<string>

  test.beforeEach(async ({ page }) => {
    requested = trackOnDemand(page)
    await page.goto(`${SITE}/view/index/`, { waitUntil: 'networkidle' })
    await expect(canvas(page)).toBeVisible({ timeout: TIMEOUT_CANVAS })
    expect([...requested]).toEqual([])
  })

  test('search keeps what is typed while the results are loading', async ({ page }) => {
    // Hold the results until the search string is typed
    let release = () => {}
    const typed = new Promise<void>(resolve => {
      release = resolve
    })
    await page.route(/\/SearchResults-[^/]+\.js$/, async route => {
      await typed
      await route.continue()
    })
    await page.keyboard.press('ControlOrMeta+k')
    const input = page.locator('[data-likec4-search-input]')
    await expect(input).toBeFocused()
    await page.keyboard.type('ware')
    release()

    const elements = page.locator('[data-likec4-search-elements]')
    await expect(elements.getByRole('button', { name: /Warehouse/ })).toBeVisible()
    await expect(elements.getByRole('button', { name: /Customer/ })).toHaveCount(0)
    await expect(input).toHaveValue('ware')
    await expect(input).toBeFocused()
    expect(requested).toContain('likec4-search')
  })

  test('element details show their content and highlight code', async ({ page }) => {
    const node = page.locator('.react-flow__node').filter({ hasText: 'Warehouse' })
    await node.hover()
    await node.getByRole('button', { name: /details/i }).click()

    const card = page.getByRole('dialog')
    await expect(card.getByText('Reserves the goods of an order')).toBeVisible()
    await expect(card.locator('code .token.keyword')).toHaveText('const')
    expect(requested).toContain('ElementDetails')
    expect(requested).toContain('code-highlight')
  })

  test('the relationships browser draws its graph', async ({ page }) => {
    await page.goto(`${SITE}/view/index/?relationships=shop`)
    await expect(page.locator('.relationships-browser.initialized .react-flow__node')).toHaveCount(3)
    expect(requested).toContain('RelationshipsBrowser')
  })
})
