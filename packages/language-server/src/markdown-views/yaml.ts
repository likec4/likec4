// YAML helpers: parse a map with node ranges, shifted to document offsets

import type { Node as YamlNode } from 'yaml'
import type { MarkdownViewDiagnostic, TextRange } from './types'
import { isMap, isNode, isScalar, isSeq, parseDocument, Scalar } from 'yaml'

/**
 * Entry of a YAML map, ranges are document offsets
 */
export interface YamlEntry {
  key: string
  keyRange: TextRange
  /**
   * Plain JS value (`null` for `key:` without value)
   */
  value: unknown
  /**
   * Range of the value, or of the key if there is no value
   */
  valueRange: TextRange
  /**
   * YAML node of the value (null if there is no value)
   */
  node: YamlNode | null
  /**
   * Offset of the YAML source in the document
   */
  offset: number
}

function nodeRange(node: YamlNode | null | undefined, offset: number): TextRange | null {
  const range = node?.range
  if (!range) {
    return null
  }
  return { start: range[0] + offset, end: range[1] + offset }
}

/**
 * Range of the scalar value without quotes
 */
export function scalarContentRange(entry: YamlEntry): TextRange {
  const node = entry.node
  if (isScalar(node) && (node.type === Scalar.QUOTE_DOUBLE || node.type === Scalar.QUOTE_SINGLE)) {
    const { start, end } = entry.valueRange
    if (end - start >= 2) {
      return { start: start + 1, end: end - 1 }
    }
  }
  return entry.valueRange
}

/**
 * Items of a sequence value, with their ranges
 */
export function sequenceItems(entry: YamlEntry): Array<{ value: unknown; range: TextRange; node: YamlNode }> | null {
  const node = entry.node
  if (!isSeq(node)) {
    return null
  }
  return node.items.flatMap(item => {
    if (!isNode(item)) {
      return []
    }
    const range = nodeRange(item, entry.offset) ?? entry.valueRange
    return [{ value: item.toJSON(), range, node: item }]
  })
}

/**
 * Parses a YAML map from `text` in the given range.
 * YAML errors are reported to `diagnostics`.
 * Returns null if the YAML is not a map (empty YAML is an empty map).
 */
export function parseYamlMap(
  text: string,
  range: TextRange,
  diagnostics: MarkdownViewDiagnostic[],
): YamlEntry[] | null {
  const offset = range.start
  const source = text.slice(range.start, range.end)
  let doc
  try {
    doc = parseDocument(source, { prettyErrors: false, uniqueKeys: true })
  } catch (e) {
    diagnostics.push({
      range,
      severity: 'error',
      message: `Invalid YAML: ${e instanceof Error ? e.message : String(e)}`,
      code: 'yaml-syntax',
    })
    return null
  }

  const toRange = (pos: [number, number]): TextRange => {
    const start = Math.min(pos[0] + offset, range.end)
    const end = Math.max(start, Math.min(pos[1] + offset, range.end))
    if (text.slice(start, end).trim() !== '') {
      return { start, end }
    }
    // Blank range (e.g. at a line end): report on the line of the next non-blank character, or on this line
    let next = start
    while (next < range.end && /\s/.test(text[next]!)) {
      next++
    }
    const anchor = next < range.end ? next : start
    const lineStart = Math.max(range.start, text.lastIndexOf('\n', anchor - 1) + 1)
    let lineEnd = text.indexOf('\n', lineStart)
    lineEnd = lineEnd < 0 ? range.end : Math.min(lineEnd, range.end)
    const line = text.slice(lineStart, lineEnd).replace(/\r$/, '')
    if (line.trim() === '') {
      return { start, end }
    }
    return { start: lineStart, end: lineStart + line.length }
  }
  for (const error of doc.errors) {
    diagnostics.push({
      range: toRange(error.pos),
      severity: 'error',
      message: `Invalid YAML: ${error.message}`,
      code: 'yaml-syntax',
    })
  }
  for (const warning of doc.warnings) {
    diagnostics.push({
      range: toRange(warning.pos),
      severity: 'warning',
      message: warning.message,
      code: 'yaml-syntax',
    })
  }
  if (doc.errors.length > 0) {
    return null
  }

  const contents = doc.contents
  if (contents === null || (isScalar(contents) && contents.value === null)) {
    return []
  }
  if (!isMap(contents)) {
    diagnostics.push({
      range: nodeRange(contents, offset) ?? range,
      severity: 'error',
      message: 'Expected "key: value" pairs',
      code: 'invalid-yaml',
    })
    return null
  }

  const entries: YamlEntry[] = []
  for (const pair of contents.items) {
    const keyNode = isNode(pair.key) ? pair.key : null
    const valueNode = isNode(pair.value) ? pair.value : null
    const keyRange = nodeRange(keyNode, offset) ?? range
    if (!isScalar(keyNode) || typeof keyNode.value !== 'string') {
      diagnostics.push({
        range: keyRange,
        severity: 'error',
        message: 'Expected a string key',
        code: 'invalid-yaml',
      })
      continue
    }
    let valueRange = nodeRange(valueNode, offset)
    if (!valueRange || valueRange.start === valueRange.end) {
      valueRange = keyRange
    }
    entries.push({
      key: keyNode.value,
      keyRange,
      value: valueNode ? valueNode.toJSON() : null,
      valueRange,
      node: valueNode && !(isScalar(valueNode) && valueNode.value === null) ? valueNode : null,
      offset,
    })
  }
  return entries
}
