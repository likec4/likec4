// Completion context in a `*.c4.md` document (experiment), see ../../markdown-views/SPEC.md
//
// Works on the raw text (line-based, like the pre-scan of the parser): while typing, the document is
// often incomplete (unclosed frontmatter or fence), so the parsed document can't be used here.

import type { Line } from '../../markdown-views/prescan'
import { isOneOf, OPENER_KEYS } from '../../markdown-views/keys'
import { splitLines } from '../../markdown-views/prescan'

/**
 * YAML region of the document
 * - `view` - view frontmatter at the top
 * - `props` - step properties: the first ```` ```yaml ```` fence right after a step heading (H2)
 * - `structural` - structural frontmatter (control flow) in the middle of the document
 */
export type YamlRegionKind = 'view' | 'props' | 'structural'

/**
 * Block opened by a structural frontmatter and not closed yet
 */
export interface OpenBlock {
  /**
   * Key as written (e.g. `par`, `parallel`, `alt`)
   */
  key: string
}

export type MarkdownViewCompletionContext =
  | {
    kind: 'ref'
    /**
     * `element` - after `[[`, `view` - after `[[view:`
     */
    ref: 'element' | 'view'
    /**
     * Text typed between `[[` (or `[[view:`) and the cursor
     */
    typed: string
    /**
     * Offset right after `[[` (or `[[view:`)
     */
    start: number
    /**
     * Offset right after `[[`
     */
    refStart: number
    /**
     * End of the rest of the target after the cursor (replace mode)
     */
    replaceEnd: number
    /**
     * Whether the closing `]]` must be inserted
     */
    needsClosing: boolean
  }
  | {
    kind: 'key'
    region: YamlRegionKind
    typed: string
    /**
     * Offset of the start of the key
     */
    start: number
    replaceEnd: number
    /**
     * Whether `: ` must be inserted after the key (the line has no colon after the cursor)
     */
    withColon: boolean
    /**
     * Keys present on other lines of the region
     */
    present: string[]
    /**
     * Open blocks before the cursor, innermost first (only for `structural`)
     */
    openBlocks: OpenBlock[]
  }
  | {
    kind: 'value'
    region: YamlRegionKind
    key: string
    typed: string
    start: number
    replaceEnd: number
    /**
     * The cursor is right after the colon: a space must be inserted before the value
     */
    needsSpace: boolean
    /**
     * Open blocks before the cursor, innermost first (only for `structural`)
     */
    openBlocks: OpenBlock[]
  }

interface Region {
  kind: YamlRegionKind | 'code'
  /**
   * Index of the first line inside the region
   */
  first: number
  /**
   * Index of the last line inside the region (inclusive)
   */
  last: number
  /**
   * Whether the region is closed (has the closing delimiter)
   */
  closed: boolean
}

const BOM = '﻿'

// `key:` or `key: value` at the start of a line (YAML block mapping), same as in the pre-scan
const yamlKeyLineRe = /^([A-Za-z_][\w-]*)\s*:(?:\s|$)/
// Opening code fence (up to 3 spaces of indentation)
const fenceOpenRe = /^ {0,3}(`{3,}|~{3,})(.*)$/
const atxH2Re = /^ {0,3}##(?:[ \t]|$)/

/**
 * Unclosed `[[` followed by target characters (and an optional `namespace:`) up to the cursor.
 * Target characters are the same as in `extractRefs` (`@likec4/core/utils`): no whitespace, `[`, `]`, `|`, `\`.
 * `\[[` is an escaped bracket in Markdown, not a ref.
 */
const unclosedRefRe = /(?<!\\)\[\[([^\s[\]|\\]*)$/
/**
 * Rest of the target after the cursor
 */
const targetRestRe = /^[^\s[\]|\\]*/
const closedRefRestRe = /^(?:\]\]|\|)/
const wordRestRe = /^[\w-]*/

const ViewNamespace = 'view:'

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

interface Fence {
  char: string
  size: number
  lang: string
}

function openFence(line: Line): Fence | null {
  const match = fenceOpenRe.exec(line.text)
  if (!match) {
    return null
  }
  const marker = match[1]!
  const char = marker[0]!
  const info = match[2]!
  if (char === '`' && info.includes('`')) {
    return null
  }
  return { char, size: marker.length, lang: info.trim().split(/\s+/)[0] ?? '' }
}

function closesFence(line: Line, fence: Fence): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line.text)
  return !!match && match[1]![0] === fence.char && match[1]!.length >= fence.size
}

/**
 * Splits the document into YAML regions and code fences.
 * Same rules as the pre-scan of the parser, but tolerant to incomplete input around the cursor:
 * - an unclosed view frontmatter extends to the first blank line;
 * - a `---` line followed by `key:` lines is a structural frontmatter even without the closing `---`;
 * - the cursor line counts as a key line (it may be empty or partially typed).
 */
function scanRegions(lines: Line[], cursorLine: number): Region[] {
  const regions: Region[] = []
  const isKeyLine = (i: number) => {
    const line = lines[i]
    if (!line) {
      return false
    }
    if (i === cursorLine) {
      return /^(?:[A-Za-z_][\w-]*\s*(?::.*)?)?$/.test(line.text) || /^\s+\S/.test(line.text)
    }
    // keys or indented lines (sequence items, nested values)
    return yamlKeyLineRe.test(line.text) || (/^\s+\S/.test(line.text) && !isBlank(line))
  }

  let index = 0
  if (isDelimiter(lines[0], true)) {
    let close = -1
    for (let i = 1; i < lines.length; i++) {
      if (isDelimiter(lines[i])) {
        close = i
        break
      }
    }
    if (close > 0) {
      regions.push({ kind: 'view', first: 1, last: close - 1, closed: true })
      index = close + 1
    } else {
      let last = 0
      while (last + 1 < lines.length && (last + 1 === cursorLine || !isBlank(lines[last + 1]!))) {
        last++
      }
      regions.push({ kind: 'view', first: 1, last, closed: false })
      index = last + 1
    }
  }

  // Last non-blank line before the current one
  let previous: Line | null = null
  for (; index < lines.length; index++) {
    const line = lines[index]!
    const fence = openFence(line)
    if (fence) {
      const isProps = fence.lang === 'yaml' && !!previous && atxH2Re.test(previous.text)
      let close = -1
      for (let i = index + 1; i < lines.length; i++) {
        if (closesFence(lines[i]!, fence)) {
          close = i
          break
        }
      }
      const last = close >= 0 ? close - 1 : lines.length - 1
      regions.push({ kind: isProps ? 'props' : 'code', first: index + 1, last, closed: close >= 0 })
      index = close >= 0 ? close : lines.length
      previous = null
      continue
    }
    if (isDelimiter(line) && isKeyLine(index + 1)) {
      let last = index
      while (isKeyLine(last + 1) && !isDelimiter(lines[last + 1])) {
        last++
      }
      const closed = isDelimiter(lines[last + 1])
      regions.push({ kind: 'structural', first: index + 1, last, closed })
      index = closed ? last + 1 : last
      previous = null
      continue
    }
    if (!isBlank(line)) {
      previous = line
    }
  }
  return regions
}

const lineKeyRe = /^([A-Za-z_][\w-]*)\s*:/

/**
 * Names of the blocks to close in an `end` value: `alt`, `[par, alt]`
 */
function endNames(value: string): string[] {
  return value.replace(/[[\]]/g, ' ').split(/[\s,]+/).filter(Boolean)
}

/**
 * Simulates the structural frontmatter blocks before the cursor (keys in written order)
 */
function openBlocksAt(lines: Line[], regions: Region[], cursorLine: number): OpenBlock[] {
  const stack: OpenBlock[] = []
  const end = (count: number) => {
    stack.splice(Math.max(0, stack.length - count), count)
  }
  for (const region of regions) {
    if (region.kind !== 'structural' || region.first > cursorLine) {
      continue
    }
    const isCurrent = cursorLine <= region.last
    // Unclosed frontmatters are not frontmatters (prose), except the one being typed
    if (!region.closed && !isCurrent) {
      continue
    }
    const last = isCurrent ? cursorLine - 1 : region.last
    let pendingEnd = false
    for (let i = region.first; i <= last; i++) {
      const text = lines[i]!.text
      const item = /^\s+-\s*(\S+)/.exec(text)
      if (item && pendingEnd) {
        end(1)
        continue
      }
      const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(text)
      if (!match) {
        continue
      }
      const key = match[1]!
      pendingEnd = false
      switch (true) {
        case key === 'end': {
          const names = endNames(match[2]!)
          if (names.length === 0) {
            pendingEnd = true
          }
          end(names.length)
          break
        }
        case isOneOf(OPENER_KEYS, key):
          stack.push({ key })
          break
      }
    }
  }
  return stack.reverse()
}

/**
 * Detects what is being typed at the offset in a `*.c4.md` document.
 * Returns `null` if nothing can be completed there.
 */
export function findCompletionContext(text: string, offset: number): MarkdownViewCompletionContext | null {
  const lines = splitLines(text)
  const cursorLine = lines.findIndex(line => offset >= line.start && offset <= line.end)
  if (cursorLine < 0) {
    return null
  }
  const line = lines[cursorLine]!
  const before = line.text.slice(0, offset - line.start)
  const after = line.text.slice(offset - line.start)

  const regions = scanRegions(lines, cursorLine)
  const region = regions.find(r => cursorLine >= r.first && cursorLine <= r.last) ?? null
  if (region?.kind === 'code') {
    return null
  }

  // Element or view ref, anywhere (except code)
  const ref = refContext(before, after, offset)
  if (ref !== undefined) {
    return ref
  }
  if (!region) {
    return null
  }
  return yamlContext(lines, regions, region, cursorLine, before, after, offset)
}

/**
 * @returns `undefined` if the cursor is not in a ref, `null` if it is in a ref that can't be completed
 */
function refContext(before: string, after: string, offset: number): MarkdownViewCompletionContext | null | undefined {
  const match = unclosedRefRe.exec(before)
  if (!match) {
    return undefined
  }
  // Inside inline code
  const backticks = before.slice(0, match.index).match(/(?<!\\)`/g)?.length ?? 0
  if (backticks % 2 === 1) {
    return undefined
  }
  const refText = match[1] ?? ''
  const refStart = offset - refText.length
  const rest = targetRestRe.exec(after)?.[0] ?? ''
  const needsClosing = !closedRefRestRe.test(after.slice(rest.length))
  const replaceEnd = offset + rest.length
  switch (true) {
    case refText.startsWith(ViewNamespace):
      return {
        kind: 'ref',
        ref: 'view',
        typed: refText.slice(ViewNamespace.length),
        start: refStart + ViewNamespace.length,
        refStart,
        replaceEnd,
        needsClosing,
      }
    // Unknown namespace
    case refText.includes(':'):
      return null
    default:
      return {
        kind: 'ref',
        ref: 'element',
        typed: refText,
        start: refStart,
        refStart,
        replaceEnd,
        needsClosing,
      }
  }
}

function yamlContext(
  lines: Line[],
  regions: Region[],
  region: Region,
  cursorLine: number,
  before: string,
  after: string,
  offset: number,
): MarkdownViewCompletionContext | null {
  const kind = region.kind
  if (kind === 'code') {
    return null
  }
  const openBlocks = kind === 'structural' ? openBlocksAt(lines, regions, cursorLine) : []
  const wordRest = wordRestRe.exec(after)?.[0] ?? ''

  // Key at the start of the line
  if (/^(?:[A-Za-z_][\w-]*)?$/.test(before)) {
    const present = [] as string[]
    for (let i = region.first; i <= region.last; i++) {
      const key = i !== cursorLine ? lineKeyRe.exec(lines[i]!.text)?.[1] : undefined
      if (key) {
        present.push(key)
      }
    }
    return {
      kind: 'key',
      region: kind,
      typed: before,
      start: offset - before.length,
      replaceEnd: offset + wordRest.length,
      withColon: !/^[\w-]*\s*:/.test(after),
      present,
      openBlocks,
    }
  }

  // Value after `key:`
  const keyValue = /^([A-Za-z_][\w-]*)\s*:(\s*)(.*)$/.exec(before)
  if (keyValue) {
    const key = keyValue[1]!
    const value = keyValue[3]!
    let typed: string
    let blocks = openBlocks
    if (key === 'end' && value.startsWith('[')) {
      // Flow sequence: `end: [par, al`
      if (!/^\[(?:\s*[\w-]+\s*,)*\s*[\w-]*$/.test(value)) {
        return null
      }
      typed = /[\w-]*$/.exec(value)![0]
      // Names before the typed one are already closed
      blocks = openBlocks.slice(endNames(value.slice(0, value.length - typed.length)).length)
    } else {
      if (!/^[\w-]*$/.test(value)) {
        return null
      }
      typed = value
    }
    return {
      kind: 'value',
      region: kind,
      key,
      typed,
      start: offset - typed.length,
      replaceEnd: offset + wordRest.length,
      needsSpace: keyValue[2] === '' && value === '',
      openBlocks: blocks,
    }
  }

  // Sequence item: `  - al`, the key is on the closest line above without indentation
  const item = /^\s+-(\s*)([\w-]*)$/.exec(before)
  if (item) {
    for (let i = cursorLine - 1; i >= region.first; i--) {
      const text = lines[i]!.text
      if (/^\s/.test(text)) {
        continue
      }
      const parent = /^([A-Za-z_][\w-]*)\s*:\s*$/.exec(text)
      if (!parent) {
        return null
      }
      const typed = item[2]!
      return {
        kind: 'value',
        region: kind,
        key: parent[1]!,
        typed,
        start: offset - typed.length,
        replaceEnd: offset + wordRest.length,
        needsSpace: item[1] === '',
        openBlocks,
      }
    }
  }
  return null
}
