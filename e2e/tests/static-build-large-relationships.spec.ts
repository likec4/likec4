// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import { expect, test } from '@playwright/test'
import { CANVAS_SELECTOR } from '../helpers/selectors'
import { TIMEOUT_CANVAS } from '../helpers/timeouts'

test.use({ viewport: { width: 1600, height: 900 } })

function curveEndpoints(path: string) {
  return Array.from(path.matchAll(/M([^C]+)C([^M]+)/g), ([, move = '', curve = '']) => {
    const [startX, startY] = move.trim().split(/[\s,]+/)
    const [endX, endY] = curve.trim().split(/[\s,]+/).slice(-2)
    return { start: [Number(startX), Number(startY)], end: [Number(endX), Number(endY)] }
  })
}

function distance([x = NaN, y = NaN]: number[], [otherX = NaN, otherY = NaN]: number[]) {
  return Math.hypot(x - otherX, y - otherY)
}

test('a hovered edge stays visible and clickable in a large relationships browser (#3775)', async ({ page }) => {
  await page.goto('/project/large-relationships/view/index/?relationships=hub&relationshipsScope=global')

  const browser = page.locator(`${CANVAS_SELECTOR}.relationships-browser[data-likec4-large-graph]`)
  await expect(browser).toBeVisible({ timeout: TIMEOUT_CANVAS })

  // Fitting 260 peers reaches the minimum zoom. Zoom around the center to reveal labels.
  const viewport = browser.locator('.react-flow__viewport')
  await expect(viewport).toHaveCSS('transform', /^matrix\(0\.05, 0, 0, 0\.05,/)
  for (let step = 0; step < 9; step++) {
    await browser.press('Control+Equal')
  }
  await expect(browser).not.toHaveAttribute('data-likec4-zoom-small', 'true')

  const edgeId = 'subjects-hub->outgoers-leaf130'
  const edge = browser.getByTestId(`rf__edge-${edgeId}`)
  const labelSelector = `.likec4-edge-label[data-edge-id="${edgeId}"]`
  const label = browser.locator(labelSelector)
  await expect(label).toHaveText('Calls leaf130')
  await expect(edge).toHaveCount(0)

  const staticPaths = browser.locator(
    '.react-flow__viewport-portal > svg > g.likec4-edge-container > path[d*="C"]:not([stroke-dasharray])',
  )
  const staticCurves = await staticPaths.evaluateAll(paths => paths.map(path => path.getAttribute('d') ?? ''))
    .then(paths => paths.flatMap(curveEndpoints))

  // Skip the hit test: once hovered, the label drawn by React Flow covers this one.
  await label.hover({ force: true })

  const flowPath = edge.locator('.react-flow__edge-path').first()
  await expect(flowPath).toBeVisible()
  const [toLabel, fromLabel] = curveEndpoints(await flowPath.getAttribute('d') ?? '')
  if (!toLabel || !fromLabel) {
    throw new Error('Expected two React Flow curves with a gap for the edge label')
  }

  // StaticEdges groups curves into shared paths. Identify the two halves by the
  // label gap, which stays fixed during hover. The static path rounds to 0.1px.
  const staticStarts = staticCurves.filter(curve => distance(curve.end, toLabel.end) <= 0.1)
  const staticEnds = staticCurves.filter(curve => distance(curve.start, fromLabel.start) <= 0.1)
  expect(staticStarts).toHaveLength(1)
  expect(staticEnds).toHaveLength(1)
  for (const curve of staticStarts) {
    expect(distance(toLabel.start, curve.start), 'source endpoint in flow coordinates').toBeLessThanOrEqual(1)
  }
  for (const curve of staticEnds) {
    expect(distance(fromLabel.end, curve.end), 'target endpoint in flow coordinates').toBeLessThanOrEqual(1)
  }

  // StaticEdges keeps its label mounted at zero opacity when React Flow takes over.
  await expect(label).toHaveCount(2)
  const flowLabel = browser.locator(
    `.likec4-edge-label-container > div:not([style*="opacity: 0"]) > ${labelSelector}`,
  )
  await expect(flowLabel).toBeVisible()
  await flowLabel.click()
  await expect(edge).toHaveClass(/\bselected\b/)

  // React Flow measures a node again when it is mounted again, and must find the same ports
  const selectedPath = await flowPath.getAttribute('d') ?? ''
  const target = browser.locator('[data-id="outgoers-leaf130"]')
  await page.mouse.wheel(0, 4000)
  await expect(target).toHaveCount(0)
  await page.mouse.wheel(0, -4000)
  await expect(target).toHaveCount(1)
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  const ends = curveEndpoints(await flowPath.getAttribute('d') ?? '')
  const expected = curveEndpoints(selectedPath)
  expect(ends).toHaveLength(2)
  expect(distance(ends[1]?.end ?? [], expected[1]?.end ?? []), 'target endpoint after remount').toBeLessThanOrEqual(1)
})
