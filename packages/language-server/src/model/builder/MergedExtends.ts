import type * as c4 from '@likec4/core'
import type {
  ParsedAstExtend,
} from '../../ast'
import {
  hasAtLeast,
  isEmpty,
  unique,
} from 'remeda'

/**
 * Fields with a single value, that `extend` can set only when the element or relationship does not define them.
 */
export type SingleValues = {
  summary?: c4.MarkdownOrString | null | undefined
  description?: c4.MarkdownOrString | null | undefined
  technology?: string | null | undefined
}

const singleValueFields = ['summary', 'description', 'technology'] as const

/**
 * The first value of each field, in document order.
 * Validation reports the other `extend` blocks that set the same field.
 */
export function firstSingleValues(sources: ReadonlyArray<SingleValues>): SingleValues {
  const result: SingleValues = {}
  for (const source of sources) {
    for (const field of singleValueFields) {
      if (!result[field] && source[field]) {
        Object.assign(result, { [field]: source[field] })
      }
    }
  }
  return result
}

/**
 * Sets the values from `extend` where the parsed element or relationship (`own`) does not define the field.
 * They replace values that come from the element kind, or the technology derived from the icon.
 */
export function applySingleValues<T extends SingleValues>(
  target: T,
  own: SingleValues & { descriptionFile?: unknown },
  values: SingleValues,
): T {
  const definesOwn = {
    summary: !!own.summary,
    description: !!own.description || !!own.descriptionFile,
    technology: !!own.technology,
  }
  const result = { ...target }
  for (const field of singleValueFields) {
    if (values[field] && !definesOwn[field]) {
      Object.assign(result, { [field]: values[field] })
    }
  }
  return result
}

export class MergedExtends {
  private singleValues = new Map<string, SingleValues[]>()

  private mergedData = new Map<string, {
    links: c4.Link[]
    tags: c4.Tag[]
    metadata: Record<string, string | string[]>
  }>()

  private mergeMetadata(
    existing: Record<string, string | string[]>,
    incoming: Record<string, string | string[]>,
  ): Record<string, string | string[]> {
    const result: Record<string, string | string[]> = { ...existing }

    for (const [key, incomingValue] of Object.entries(incoming)) {
      const existingValue = result[key]

      if (existingValue === undefined) {
        result[key] = incomingValue
        continue
      }

      // Convert both values to arrays to make merging easier.
      const existingArray = Array.isArray(existingValue) ? existingValue : [existingValue]
      const incomingArray = Array.isArray(incomingValue) ? incomingValue : [incomingValue]

      // Merge and deduplicate based on value.
      const merged = unique([...existingArray, ...incomingArray])

      result[key] = merged.length === 1 ? merged[0]! : merged
    }

    return result
  }

  merge(parsedExtends: ParsedAstExtend[]): void {
    for (const parsedExtend of parsedExtends) {
      const { id, links, tags, metadata, summary, description, technology } = parsedExtend
      if (summary || description || technology) {
        const values = this.singleValues.get(id) ?? []
        values.push({ summary, description, technology })
        this.singleValues.set(id, values)
      }
      const existing = this.mergedData.get(id) ?? {
        links: [],
        tags: [],
        metadata: {},
      }
      if (links) {
        existing.links.push(...links)
      }
      if (tags) {
        existing.tags = unique([
          ...existing.tags,
          ...tags,
        ])
      }
      if (metadata) {
        existing.metadata = this.mergeMetadata(existing.metadata, metadata)
      }
      this.mergedData.set(id, existing)
    }
  }

  /**
   * Sets the single-value fields from `extend` on an element built from `parsed`,
   * see {@link applySingleValues}.
   */
  applySingleValues<E extends SingleValues & { id: string }>(
    el: E,
    parsed: SingleValues & { descriptionFile?: unknown },
  ): E {
    const values = this.singleValues.get(el.id)
    return values ? applySingleValues(el, parsed, firstSingleValues(values)) : el
  }

  applyExtended<
    E extends {
      id: string
      tags?: readonly string[] | null
      links?: readonly c4.Link[] | null
      metadata?: Record<string, string | string[]>
    },
  >(el: E): E {
    const extendData = this.mergedData.get(el.id)
    if (!extendData) {
      return el
    }

    let links = extendData.links
    if (el.links && el.links.length > 0) {
      links = [
        ...el.links,
        ...links,
      ]
    }

    let tags = extendData.tags
    if (el.tags && el.tags.length > 0) {
      tags = unique([
        ...el.tags as c4.Tag[],
        ...tags,
      ])
    }

    let metadata = extendData.metadata
    if (el.metadata) {
      metadata = this.mergeMetadata(el.metadata, extendData.metadata)
    }

    return {
      ...el,
      tags: hasAtLeast(tags, 1) ? tags : null,
      links: hasAtLeast(links, 1) ? links : null,
      ...(!isEmpty(metadata) && { metadata }),
    }
  }
}
