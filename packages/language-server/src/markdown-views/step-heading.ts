// Step heading: `## [[source]] -> [[target]]: title` (or `<-`)

import type { MarkdownRef } from '@likec4/core/utils'
import type { MarkdownViewDiagnostic, TextRange } from './types'
import { inlineMarkdownToText } from './markdown'

export interface StepHeading {
  /**
   * Source ref as written (left side)
   */
  left: MarkdownRef
  /**
   * Target ref as written (right side)
   */
  right: MarkdownRef
  isBackward: boolean
  /**
   * Plain text title, null if not specified
   */
  title: string | null
  /**
   * Refs in the title
   */
  titleRefs: MarkdownRef[]
}

export type StepHeadingResult =
  | { ok: true; heading: StepHeading }
  | { ok: false; diagnostic: MarkdownViewDiagnostic }

const STEP_SYNTAX = '"## [[source]] -> [[target]]: title"'

const arrowRe = /^\s*(->|<-)\s*$/

/**
 * Parses the content of an H2 heading as a step.
 *
 * @param text - document text
 * @param content - range of the heading content (without `##`)
 * @param headingRange - range of the whole heading, used for diagnostics
 * @param allRefs - refs of the segment (document offsets)
 * @param setext - true if this is a setext heading (underlined with `---`)
 */
export function parseStepHeading(
  text: string,
  content: TextRange,
  headingRange: TextRange,
  allRefs: readonly MarkdownRef[],
  setext: boolean,
): StepHeadingResult {
  const refs = allRefs.filter(ref => ref.range.start >= content.start && ref.range.end <= content.end)

  const fail = (
    message: string,
    range: TextRange = headingRange,
    code = 'invalid-step-heading',
  ): StepHeadingResult => ({
    ok: false,
    diagnostic: {
      range,
      severity: 'error',
      message: setext
        ? `${message}. This line is followed by "---" and is parsed as H2 heading, add a blank line before "---" to make it a horizontal rule`
        : message,
      code,
    },
  })

  const left = refs[0]
  const right = refs[1]
  if (!left || text.slice(content.start, left.range.start).trim() !== '') {
    return fail(`H2 heading must be a step ${STEP_SYNTAX}`)
  }
  if (!right) {
    return fail(`Step must have a source and a target, expected ${STEP_SYNTAX}`)
  }
  const arrowMatch = arrowRe.exec(text.slice(left.range.end, right.range.start))
  if (!arrowMatch) {
    return fail(
      `Expected "->" or "<-" between source and target (relationship kinds are set with "kind" in step properties)`,
      { start: left.range.end, end: right.range.start },
    )
  }
  for (const ref of [left, right]) {
    if (ref.kind !== 'element') {
      return fail(`Step source and target must be element refs "[[fqn]]"`, ref.range)
    }
  }

  const rest = text.slice(right.range.end, content.end)
  const next = refs[2]
  if (next && arrowRe.test(text.slice(right.range.end, next.range.start))) {
    return fail(
      'Chains of steps are not supported, use a separate heading for each step',
      { start: right.range.end, end: next.range.end },
      'step-chain',
    )
  }

  let title: string | null = null
  let titleRefs: MarkdownRef[] = []
  if (rest.trim() !== '') {
    const colon = /^\s*:/.exec(rest)
    if (!colon) {
      return fail(`Unexpected text after the target, expected ": title"`, {
        start: right.range.end,
        end: content.end,
      })
    }
    const titleStart = right.range.end + colon[0].length
    title = inlineMarkdownToText(text.slice(titleStart, content.end)) || null
    titleRefs = refs.filter(ref => ref.range.start >= titleStart)
  }

  return {
    ok: true,
    heading: {
      left,
      right,
      isBackward: arrowMatch[1] === '<-',
      title,
      titleRefs,
    },
  }
}
