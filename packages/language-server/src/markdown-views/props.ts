// YAML properties: view frontmatter, step properties, structural frontmatter

import type * as c4 from '@likec4/core'
import type { StructureBuilder } from './structure'
import type { MarkdownRefOccurrence, MarkdownViewDiagnostic, TextRange } from './types'
import type { YamlEntry } from './yaml'
import { extractRefs } from '@likec4/core/utils'
import { isMap, isScalar } from 'yaml'
import {
  ALT_BRANCH_KEYS,
  ARROW_TYPES,
  EDGE_ROUTINGS,
  formatKeys,
  isOneOf,
  LINE_TYPES,
  OPENER_KEYS,
  STEP_PROPS_KEYS,
  STRUCTURAL_KEYS,
  TRY_SECTION_KEYS,
  VIEW_KEYS,
  VIEW_VARIANTS,
} from './keys'
import { scalarContentRange, sequenceItems } from './yaml'

class Reporter {
  constructor(readonly diagnostics: MarkdownViewDiagnostic[]) {}

  error(range: TextRange, message: string, code: string): void {
    this.diagnostics.push({ range, severity: 'error', message, code })
  }

  unknownKey(entry: YamlEntry, expected: readonly string[]): void {
    this.error(entry.keyRange, `Unknown key "${entry.key}", expected one of: ${formatKeys(expected)}`, 'unknown-key')
  }

  invalidValue(entry: YamlEntry, message: string): void {
    this.error(entry.valueRange, message, 'invalid-value')
  }
}

/**
 * Scalar value as a string (numbers and booleans are converted), null for empty values
 */
function scalarString(entry: YamlEntry): string | null | undefined {
  const value = entry.value
  switch (true) {
    case value === null:
      return null
    case typeof value === 'string':
      return value
    case typeof value === 'number' || typeof value === 'boolean':
      return String(value)
    default:
      return undefined
  }
}

// View frontmatter

export interface ViewFrontmatter {
  id: { value: string; range: TextRange } | null
  variant: c4.DynamicViewDisplayVariant | undefined
  tags: c4.NonEmptyArray<c4.Tag> | null
  order: number | undefined
  links: c4.NonEmptyArray<c4.Link> | null
  routing: c4.EdgeRouting | undefined
}

function parseLink(value: unknown): c4.Link | null {
  if (typeof value === 'string' && value.trim() !== '') {
    return { url: value.trim() }
  }
  if (value && typeof value === 'object' && 'url' in value && typeof value.url === 'string' && value.url.trim()) {
    const title = 'title' in value && typeof value.title === 'string' && value.title.trim() !== ''
      ? value.title.trim()
      : undefined
    const keys = Object.keys(value)
    if (keys.some(k => k !== 'url' && k !== 'title')) {
      return null
    }
    return title ? { title, url: value.url.trim() } : { url: value.url.trim() }
  }
  return null
}

/**
 * Parses view frontmatter entries
 */
export function parseViewFrontmatter(
  entries: readonly YamlEntry[],
  diagnostics: MarkdownViewDiagnostic[],
): ViewFrontmatter {
  const report = new Reporter(diagnostics)
  const result: ViewFrontmatter = {
    id: null,
    variant: undefined,
    tags: null,
    order: undefined,
    links: null,
    routing: undefined,
  }
  for (const entry of entries) {
    switch (entry.key) {
      case 'id': {
        const value = scalarString(entry)
        if (typeof value === 'string') {
          result.id = { value: value.trim(), range: scalarContentRange(entry) }
        } else {
          report.invalidValue(entry, 'Expected view id')
          result.id = { value: '', range: entry.valueRange }
        }
        break
      }
      case 'variant': {
        if (isOneOf(VIEW_VARIANTS, entry.value)) {
          result.variant = entry.value
        } else {
          report.invalidValue(entry, `Invalid display variant: ${formatKeys(VIEW_VARIANTS)} are allowed`)
        }
        break
      }
      case 'routing': {
        if (isOneOf(EDGE_ROUTINGS, entry.value)) {
          result.routing = entry.value
        } else {
          report.invalidValue(entry, `Invalid routing: ${formatKeys(EDGE_ROUTINGS)} are allowed`)
        }
        break
      }
      case 'order': {
        if (typeof entry.value === 'number' && Number.isFinite(entry.value)) {
          result.order = entry.value
        } else {
          report.invalidValue(entry, 'Expected a number')
        }
        break
      }
      case 'tags': {
        const items = sequenceItems(entry) ?? (typeof entry.value === 'string'
          ? [{ value: entry.value, range: entry.valueRange }]
          : null)
        if (!items) {
          report.invalidValue(entry, 'Expected a list of tags')
          break
        }
        const tags: c4.Tag[] = []
        for (const item of items) {
          const tag = typeof item.value === 'string' ? item.value.trim().replace(/^#/, '') : ''
          if (tag === '' || /\s/.test(tag)) {
            report.error(item.range, 'Invalid tag', 'invalid-value')
            continue
          }
          if (!tags.includes(tag as c4.Tag)) {
            tags.push(tag as c4.Tag)
          }
        }
        result.tags = tags.length > 0 ? (tags as c4.NonEmptyArray<c4.Tag>) : null
        break
      }
      case 'links': {
        const items = sequenceItems(entry) ?? (entry.value !== null
          ? [{ value: entry.value, range: entry.valueRange }]
          : null)
        if (!items) {
          report.invalidValue(entry, 'Expected a list of links')
          break
        }
        const links: c4.Link[] = []
        for (const item of items) {
          const link = parseLink(item.value)
          if (link) {
            links.push(link)
          } else {
            report.error(item.range, 'Expected a URL or { url, title }', 'invalid-value')
          }
        }
        result.links = links.length > 0 ? (links as c4.NonEmptyArray<c4.Link>) : null
        break
      }
      default: {
        if (STRUCTURAL_KEYS.has(entry.key)) {
          report.error(
            entry.keyRange,
            `"${entry.key}" is not allowed in the view frontmatter (the first "---" block of the file), `
              + 'add a heading or text before the structural frontmatter',
            'unknown-key',
          )
        } else {
          report.unknownKey(entry, VIEW_KEYS)
        }
      }
    }
  }
  return result
}

// Step properties

export type StepProps = {
  -readonly [K in 'title' | 'technology' | 'kind' | 'color' | 'line' | 'head' | 'tail' | 'navigateTo' | 'description']?:
    c4.Step[K]
}

export interface ParsedStepProps {
  props: StepProps
  refs: MarkdownRefOccurrence[]
  /**
   * Ranges of property values
   */
  ranges: Partial<Record<keyof StepProps, TextRange>>
}

/**
 * Refs in the raw source of a YAML scalar
 */
function refsInScalar(text: string, entry: YamlEntry): MarkdownRefOccurrence[] {
  const { start, end } = entry.valueRange
  if (!isScalar(entry.node)) {
    return []
  }
  return extractRefs(text.slice(start, end)).flatMap((ref): MarkdownRefOccurrence[] => {
    if (ref.kind === 'unknown') {
      return []
    }
    return [{
      kind: ref.kind,
      target: ref.target,
      range: { start: ref.targetRange.start + start, end: ref.targetRange.end + start },
      fullRange: { start: ref.range.start + start, end: ref.range.end + start },
      context: 'step-props',
    }]
  })
}

/**
 * Parses step properties (the `yaml` fence right after the step heading)
 */
export function parseStepProps(
  text: string,
  entries: readonly YamlEntry[],
  diagnostics: MarkdownViewDiagnostic[],
): ParsedStepProps {
  const report = new Reporter(diagnostics)
  const result: ParsedStepProps = { props: {}, refs: [], ranges: {} }
  const { props, ranges } = result

  for (const entry of entries) {
    if (!isOneOf(STEP_PROPS_KEYS, entry.key)) {
      report.unknownKey(entry, STEP_PROPS_KEYS)
      continue
    }
    const key = entry.key
    const value = scalarString(entry)
    if (value === undefined) {
      report.invalidValue(entry, `Expected a string value`)
      continue
    }
    if (value === null || value.trim() === '') {
      continue
    }
    ranges[key] = scalarContentRange(entry)
    switch (key) {
      case 'title':
      case 'technology': {
        props[key] = value.trim()
        result.refs.push(...refsInScalar(text, entry))
        break
      }
      case 'description': {
        props.description = { md: value.trim() }
        result.refs.push(...refsInScalar(text, entry))
        break
      }
      case 'kind': {
        props.kind = value.trim() as c4.RelationshipKind
        break
      }
      case 'color': {
        props.color = value.trim() as c4.Color
        break
      }
      case 'line': {
        if (isOneOf(LINE_TYPES, value)) {
          props.line = value
        } else {
          report.invalidValue(entry, `Invalid line type: ${formatKeys(LINE_TYPES)} are allowed`)
        }
        break
      }
      case 'head':
      case 'tail': {
        if (isOneOf(ARROW_TYPES, value)) {
          props[key] = value
        } else {
          report.invalidValue(entry, `Invalid arrow type: ${formatKeys(ARROW_TYPES)} are allowed`)
        }
        break
      }
      case 'navigateTo': {
        const target = value.trim()
        props.navigateTo = target as c4.ViewId
        const range = scalarContentRange(entry)
        result.refs.push({ kind: 'view', target, range, fullRange: range, context: 'step-props' })
        break
      }
    }
  }
  return result
}

// Structural frontmatter

/**
 * Feeds keys of a structural frontmatter to the builder, in written order
 */
export function processStructuralEntries(
  entries: readonly YamlEntry[],
  builder: StructureBuilder,
  diagnostics: MarkdownViewDiagnostic[],
): void {
  const report = new Reporter(diagnostics)
  for (const entry of entries) {
    const key = entry.key
    if (!STRUCTURAL_KEYS.has(key)) {
      report.unknownKey(entry, [...STRUCTURAL_KEYS])
      continue
    }
    if (key === 'end') {
      const items = sequenceItems(entry) ?? (entry.value !== null
        ? [{ value: entry.value, range: scalarContentRange(entry) }]
        : [])
      const names = items.flatMap(item => {
        if (typeof item.value !== 'string' || item.value.trim() === '') {
          report.error(item.range, 'Expected the name of the block to close', 'invalid-value')
          return []
        }
        return [{ name: item.value.trim(), range: item.range }]
      })
      if (names.length === items.length) {
        builder.end(names, entry.keyRange)
      }
      continue
    }

    let title: string | undefined
    const value = scalarString(entry)
    if (value === undefined || isMap(entry.node)) {
      report.invalidValue(entry, 'Expected a title (or nothing)')
    } else {
      title = value?.trim() || undefined
    }

    switch (true) {
      case isOneOf(OPENER_KEYS, key): {
        builder.open(key, title, entry.keyRange)
        break
      }
      case isOneOf(ALT_BRANCH_KEYS, key): {
        builder.branch(key, title, entry.keyRange)
        break
      }
      case isOneOf(TRY_SECTION_KEYS, key): {
        builder.trySection(key, title, entry.keyRange)
        break
      }
    }
  }
}
