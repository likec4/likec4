// Line-based pre-scan of a `*.c4.md` document, see ./SPEC.md
//
// Frontmatter blocks are detected on lines, before Markdown parsing:
// CommonMark would see a thematic break followed by a setext heading.

import type { MarkdownViewDiagnostic, TextRange } from './types'
import { STRUCTURAL_KEYS } from './keys'

/**
 * Line of the source text
 */
export interface Line {
  /**
   * Offset of the first character
   */
  start: number
  /**
   * Offset after the last character, excluding the line ending
   */
  end: number
  /**
   * Line text, without the line ending
   */
  text: string
}

/**
 * YAML frontmatter, delimited by `---` lines
 */
export interface FrontmatterBlock {
  /**
   * From the opening `---` to the end of the closing `---`
   */
  range: TextRange
  /**
   * YAML source between the delimiters (from the first YAML line to the start of the closing `---`)
   */
  yaml: TextRange
}

/**
 * Part of the document after the view frontmatter
 */
export type Segment =
  | { kind: 'markdown'; range: TextRange }
  | ({ kind: 'frontmatter' } & FrontmatterBlock)

export interface PrescanResult {
  lines: Line[]
  viewFrontmatter: FrontmatterBlock | null
  segments: Segment[]
  diagnostics: MarkdownViewDiagnostic[]
}

const lineBreakRe = /\r\n|\r|\n/g

/**
 * Splits text into lines, keeping offsets
 */
export function splitLines(text: string): Line[] {
  const lines: Line[] = []
  let start = 0
  for (const match of text.matchAll(lineBreakRe)) {
    lines.push({ start, end: match.index, text: text.slice(start, match.index) })
    start = match.index + match[0].length
  }
  lines.push({ start, end: text.length, text: text.slice(start) })
  return lines
}

const BOM = '﻿'

function isDelimiter(line: Line | undefined, first = false): boolean {
  if (!line) {
    return false
  }
  const text = first && line.text.startsWith(BOM) ? line.text.slice(1) : line.text
  return text.trimEnd() === '---'
}

function isBlank(line: Line): boolean {
  return line.text.trim() === ''
}

// `key:` or `key: value` at the start of a line (YAML block mapping)
const yamlKeyLineRe = /^([A-Za-z_][\w-]*)\s*:(?:\s|$)/

// Opening code fence (up to 3 spaces of indentation)
const fenceOpenRe = /^ {0,3}(`{3,}|~{3,})(.*)$/

interface Fence {
  char: string
  size: number
}

function openFence(line: Line): Fence | null {
  const match = fenceOpenRe.exec(line.text)
  if (!match) {
    return null
  }
  const marker = match[1]!
  const char = marker[0]!
  // Info string of a backtick fence can't contain backticks
  if (char === '`' && match[2]!.includes('`')) {
    return null
  }
  return { char, size: marker.length }
}

function closesFence(line: Line, fence: Fence): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line.text)
  return !!match && match[1]![0] === fence.char && match[1]!.length >= fence.size
}

/**
 * Finds the closing `---` of a frontmatter that starts at `openIndex`.
 * If `stopAtBlank` is set, a blank line ends the search (structural frontmatter has no blank lines).
 */
function findClosing(lines: Line[], openIndex: number, stopAtBlank: boolean): number {
  for (let i = openIndex + 1; i < lines.length; i++) {
    const line = lines[i]!
    if (isDelimiter(line)) {
      return i
    }
    if (stopAtBlank && isBlank(line)) {
      return -1
    }
  }
  return -1
}

function toBlock(lines: Line[], open: number, close: number): FrontmatterBlock {
  const openLine = lines[open]!
  const closeLine = lines[close]!
  const yamlStart = lines[open + 1]!.start
  return {
    range: { start: openLine.start, end: closeLine.end },
    yaml: { start: Math.min(yamlStart, closeLine.start), end: closeLine.start },
  }
}

/**
 * Splits the document into view frontmatter, structural frontmatter blocks and Markdown segments.
 */
export function prescan(text: string): PrescanResult {
  const lines = splitLines(text)
  const diagnostics: MarkdownViewDiagnostic[] = []
  const segments: Segment[] = []

  let viewFrontmatter: FrontmatterBlock | null = null
  let index = 0

  if (isDelimiter(lines[0], true)) {
    const close = findClosing(lines, 0, false)
    if (close > 0) {
      viewFrontmatter = toBlock(lines, 0, close)
      index = close + 1
    } else {
      diagnostics.push({
        range: { start: lines[0]!.start, end: lines[0]!.end },
        severity: 'error',
        message: 'View frontmatter is not closed, expected a closing "---" line',
        code: 'unclosed-frontmatter',
      })
    }
  }

  let markdownStart = index < lines.length ? lines[index]!.start : text.length
  let fence: Fence | null = null

  const pushMarkdown = (end: number) => {
    if (end > markdownStart) {
      segments.push({ kind: 'markdown', range: { start: markdownStart, end } })
    }
  }

  for (; index < lines.length; index++) {
    const line = lines[index]!
    if (fence) {
      if (closesFence(line, fence)) {
        fence = null
      }
      continue
    }
    fence = openFence(line)
    if (fence || !isDelimiter(line)) {
      continue
    }
    const keyLine = lines[index + 1]
    const keyMatch = keyLine && yamlKeyLineRe.exec(keyLine.text)
    if (!keyMatch) {
      continue
    }
    const close = findClosing(lines, index, true)
    if (close < 0) {
      if (STRUCTURAL_KEYS.has(keyMatch[1]!)) {
        diagnostics.push({
          range: { start: line.start, end: keyLine.end },
          severity: 'warning',
          message:
            'Looks like a structural frontmatter, but there is no closing "---" line (blank lines are not allowed inside)',
          code: 'unclosed-frontmatter',
        })
      }
      continue
    }
    pushMarkdown(line.start)
    segments.push({ kind: 'frontmatter', ...toBlock(lines, index, close) })
    index = close
    markdownStart = lines[close + 1]?.start ?? text.length
  }
  pushMarkdown(text.length)

  return { lines, viewFrontmatter, segments, diagnostics }
}
