import {
  type PreparedTextWithSegments,
  layout,
  layoutWithLines,
  measureNaturalWidth,
  prepare,
  prepareWithSegments,
} from '@chenglou/pretext'
import { withFontMetrics } from './measure'

/**
 * Finds the narrowest width that keeps the same number of lines as at `maxWidth`,
 * so lines are roughly equal (like CSS `text-wrap: balance`)
 */
function balancedWidth(
  paragraph: string,
  prepared: PreparedTextWithSegments,
  { maxWidth, lineHeight, font }: { maxWidth: number; lineHeight: number; font: string },
): number {
  const lineCount = layout(prepared, maxWidth, lineHeight).lineCount
  if (lineCount <= 1) {
    return maxWidth
  }
  // never go narrower than the longest word, otherwise words are broken in the middle
  const longestWord = Math.max(
    ...paragraph.split(/\s+/).map(word => word ? measureNaturalWidth(prepare(word, font)) : 0),
  )
  if (longestWord >= maxWidth) {
    return maxWidth
  }
  let lo = longestWord
  let hi = maxWidth
  if (layout(prepared, lo, lineHeight).lineCount === lineCount) {
    return lo
  }
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2
    if (layout(prepared, mid, lineHeight).lineCount > lineCount) {
      lo = mid
    } else {
      hi = mid
    }
  }
  return hi
}

const ELLIPSIS = '…'

/**
 * Ends `line` with an ellipsis (`…`), dropping trailing words (or characters of a single long word)
 * until the resulting line fits within `maxWidth`.
 */
function truncateWithEllipsis(line: string, maxWidth: number, font: string): string {
  const base = line.endsWith(ELLIPSIS) ? line.slice(0, -1).trimEnd() : line
  if (!base) {
    return ELLIPSIS
  }
  const fits = (candidate: string) => measureNaturalWidth(prepare(candidate, font)) <= maxWidth
  const withEllipsis = `${base}${ELLIPSIS}`
  if (fits(withEllipsis)) {
    return withEllipsis
  }

  const words = base.split(/\s+/)
  for (let i = words.length - 1; i >= 1; i--) {
    const candidate = `${words.slice(0, i).join(' ')}${ELLIPSIS}`
    if (fits(candidate)) {
      return candidate
    }
  }

  const chars = Array.from(words[0]!)
  for (let i = chars.length - 1; i >= 1; i--) {
    const candidate = `${chars.slice(0, i).join('')}${ELLIPSIS}`
    if (fits(candidate)) {
      return candidate
    }
  }

  return ELLIPSIS
}

export type WrappedText = {
  lines: string[]
  /**
   * Width of the widest line
   */
  width: number
}

/**
 * Wraps text to lines not wider than `maxWidth`, as the browser does
 * with `overflow-wrap: anywhere` and `white-space-collapse: preserve-breaks` (explicit line breaks are kept).
 * When `maxLines` cuts lines off, the last kept line ends with `…` trimmed to fit `maxWidth`.
 */
export function wrapText(
  text: string,
  { font, maxWidth, lineHeight, maxLines, balance = false }: {
    /**
     * Canvas font, see `canvasFont`
     */
    font: string
    maxWidth: number
    lineHeight: number
    maxLines?: number | undefined
    /**
     * Balance lines (like CSS `text-wrap: balance`), does not change the number of lines
     */
    balance?: boolean
  },
): WrappedText {
  return withFontMetrics(() => {
    let lines: string[] = []
    for (const paragraph of text.trim().split(/\r?\n/)) {
      if (!paragraph.trim()) {
        lines.push('')
        continue
      }
      const prepared = prepareWithSegments(paragraph, font)
      const width = balance ? balancedWidth(paragraph, prepared, { maxWidth, lineHeight, font }) : maxWidth
      for (const line of layoutWithLines(prepared, width, lineHeight).lines) {
        lines.push(line.text.trim())
      }
    }
    if (maxLines !== undefined && lines.length > maxLines) {
      lines = lines.slice(0, maxLines)
      if (lines.length > 0) {
        lines[lines.length - 1] = truncateWithEllipsis(lines[lines.length - 1]!, maxWidth, font)
      }
    }
    const width = Math.max(0, ...lines.map(line => line ? measureNaturalWidth(prepare(line, font)) : 0))
    return { lines, width }
  })
}
