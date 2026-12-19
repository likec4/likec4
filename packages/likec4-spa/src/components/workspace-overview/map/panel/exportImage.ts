import type { BBox } from '@likec4/core/types'
import type { toBlob } from 'html-to-image'

export type OverviewImageFormat = 'png' | 'jpeg'

const PADDING = 32
const MAX_PIXEL_RATIO = 2
const JPEG_QUALITY = 0.95
const MAX_CANVAS_SIDE = 8_000
const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/**
 * Scale of the edge-count badges. The map sets it to the inverse zoom.
 * The export sets it to 1, so the badges keep their size in the image.
 */
export const BadgeScaleProperty = '--likec4-badge-scale'

/**
 * Saves the whole overview, not only the visible area, as an image file.
 *
 * Requires: `viewport` is the XYFlow viewport element, `bounds` covers the shown content,
 * `badgeLayer` holds the badge scale.
 */
export async function exportOverviewAsImage(params: {
  viewport: HTMLElement
  badgeLayer: HTMLElement
  bounds: BBox
  format: OverviewImageFormat
  filename: string
}): Promise<void> {
  const { viewport, badgeLayer, bounds, format, filename } = params
  const width = Math.ceil(bounds.width + PADDING * 2)
  const height = Math.ceil(bounds.height + PADDING * 2)
  const options = {
    width,
    height,
    pixelRatio: Math.min(MAX_PIXEL_RATIO, MAX_CANVAS_SIDE / Math.max(width, height)),
    backgroundColor: resolveBackgroundColor(viewport),
    cacheBust: true,
    imagePlaceholder: TRANSPARENT_PIXEL,
    quality: JPEG_QUALITY,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${PADDING - bounds.x}px, ${PADDING - bounds.y}px) scale(1)`,
    },
  }
  const blob = await captureAtScale(viewport, badgeLayer, options, format)
  if (!blob) {
    throw new Error(`Failed to create ${format} blob`)
  }
  downloadBlob(blob, `${filename}.${format === 'jpeg' ? 'jpg' : 'png'}`)
}

/**
 * Captures the viewport with badges at scale 1. Restores the live scale after the capture.
 */
async function captureAtScale(
  viewport: HTMLElement,
  badgeLayer: HTMLElement,
  options: NonNullable<Parameters<typeof toBlob>[1]>,
  format: OverviewImageFormat,
): Promise<Blob | null> {
  const { toBlob, toJpeg } = await import('html-to-image')
  const liveScale = badgeLayer.style.getPropertyValue(BadgeScaleProperty)
  badgeLayer.style.setProperty(BadgeScaleProperty, '1')
  try {
    // toBlob always encodes PNG, so JPEG goes through a data URL
    return format === 'jpeg'
      ? await (await fetch(await toJpeg(viewport, options))).blob()
      : await toBlob(viewport, options)
  } finally {
    badgeLayer.style.setProperty(BadgeScaleProperty, liveScale)
  }
}

/**
 * Saves text, for example DOT or D2 source, as a file.
 */
export function downloadText(content: string, filename: string): void {
  downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), filename)
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

/**
 * First opaque background up the tree. JPEG has no alpha channel.
 */
function resolveBackgroundColor(element: HTMLElement): string {
  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    const color = getComputedStyle(current).backgroundColor
    if (color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
      return color
    }
  }
  return '#ffffff'
}
