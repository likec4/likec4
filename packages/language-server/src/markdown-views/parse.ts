// Parser of `*.c4.md` documents, see ./SPEC.md

import type { MarkdownRef } from '@likec4/core/utils'
import type { Block } from './markdown'
import type { ParsedStepProps, ViewFrontmatter } from './props'
import type { StepHeading } from './step-heading'
import type {
  MarkdownDynamicView,
  MarkdownRefContext,
  MarkdownRefOccurrence,
  MarkdownStepLocation,
  MarkdownViewDiagnostic,
  MarkdownViewDocument,
  TextRange,
} from './types'
import * as c4 from '@likec4/core'
import { VIEW_ID_RE } from './keys'
import { inlineMarkdownToText, isSetextHeading, parseSegment } from './markdown'
import { prescan } from './prescan'
import { parseStepProps, parseViewFrontmatter, processStructuralEntries } from './props'
import { parseStepHeading } from './step-heading'
import { StructureBuilder } from './structure'
import { MARKDOWN_VIEW_SUFFIX } from './types'
import { parseYamlMap } from './yaml'

/**
 * Extra info about a parsed document, not part of the contract
 * (e.g. ranges of step properties for semantic diagnostics)
 */
export interface MarkdownViewDocumentExtras {
  /**
   * Ranges of step property values, by astPath
   */
  stepProps: Map<string, ParsedStepProps['ranges']>
}

const extras = new WeakMap<MarkdownViewDocument, MarkdownViewDocumentExtras>()

/**
 * Returns extra info about a document returned by {@link parseMarkdownView}
 */
export function getDocumentExtras(doc: MarkdownViewDocument): MarkdownViewDocumentExtras | undefined {
  return extras.get(doc)
}

/**
 * View id from the file name: last path segment without `.c4.md`
 */
export function viewIdFromUri(uri: string): string {
  let name = uri.split(/[\\/]/).pop() ?? ''
  name = name.replace(/[?#].*$/, '')
  try {
    name = decodeURIComponent(name)
  } catch {
    // keep as is
  }
  if (name.toLowerCase().endsWith(MARKDOWN_VIEW_SUFFIX)) {
    name = name.slice(0, -MARKDOWN_VIEW_SUFFIX.length)
  }
  return name
}

/**
 * Step section: H2 heading and the following blocks until the next H2 or structural frontmatter
 */
interface StepSection {
  headingBlock: Block
  heading: StepHeading
  blocks: Block[]
}

/**
 * Item of the document in order
 */
type Item =
  | { kind: 'step'; section: StepSection }
  | { kind: 'frontmatter'; yaml: TextRange }

/**
 * Removes trailing thematic breaks (`---`)
 */
function trimTrailingBreaks(blocks: Block[]): Block[] {
  let end = blocks.length
  while (end > 0 && blocks[end - 1]!.node.type === 'thematicBreak') {
    end--
  }
  return blocks.slice(0, end)
}

function blocksRange(blocks: readonly Block[]): TextRange | null {
  const first = blocks[0]
  const last = blocks[blocks.length - 1]
  if (!first || !last) {
    return null
  }
  return { start: first.range.start, end: last.range.end }
}

function contains(range: TextRange | null, inner: TextRange): boolean {
  return !!range && inner.start >= range.start && inner.end <= range.end
}

class Parser {
  readonly diagnostics: MarkdownViewDiagnostic[] = []
  readonly refs: MarkdownRefOccurrence[] = []
  readonly steps: MarkdownStepLocation[] = []
  readonly stepProps = new Map<string, ParsedStepProps['ranges']>()
  /**
   * All refs found in Markdown, classified later
   */
  private readonly markdownRefs: MarkdownRef[] = []
  /**
   * Regions of the document with ref context (first match wins)
   */
  private readonly regions: Array<{ range: TextRange; context: MarkdownRefContext }> = []
  /**
   * Refs that are already classified (step heading refs)
   */
  private readonly handledRefs = new Set<MarkdownRef>()

  constructor(readonly text: string, readonly uri: string) {}

  parse(): MarkdownViewDocument {
    const text = this.text
    const scan = prescan(text)
    this.diagnostics.push(...scan.diagnostics)

    // View frontmatter
    let frontmatter: ViewFrontmatter | null = null
    if (scan.viewFrontmatter) {
      const entries = parseYamlMap(text, scan.viewFrontmatter.yaml, this.diagnostics)
      frontmatter = parseViewFrontmatter(entries ?? [], this.diagnostics)
    }

    // Markdown segments and frontmatter blocks in order
    const preamble: Block[] = []
    const items: Item[] = []
    let current: Block[] = preamble
    // Blocks after a structural frontmatter or invalid heading, until the next step (ignored by the model)
    const ignored: Block[] = []

    for (const segment of scan.segments) {
      if (segment.kind === 'frontmatter') {
        items.push({ kind: 'frontmatter', yaml: segment.yaml })
        current = ignored
        continue
      }
      const parsed = parseSegment(text, segment.range)
      this.markdownRefs.push(...parsed.refs)
      for (const block of parsed.blocks) {
        if (block.node.type === 'heading' && block.node.depth === 2) {
          const heading = this.parseHeading(block, parsed.refs)
          if (heading) {
            const section: StepSection = { headingBlock: block, heading, blocks: [] }
            items.push({ kind: 'step', section })
            current = section.blocks
          } else {
            current = ignored
          }
          continue
        }
        current.push(block)
      }
    }

    // Title and description
    const h1Index = preamble.findIndex(b => b.node.type === 'heading' && b.node.depth === 1)
    const h1 = h1Index >= 0 ? preamble[h1Index]! : null
    let title: string | null = null
    if (h1?.contentRange) {
      title = inlineMarkdownToText(text.slice(h1.contentRange.start, h1.contentRange.end)) || null
      this.regions.push({ range: h1.range, context: 'view-title' })
    }
    const descriptionBlocks = trimTrailingBreaks(preamble.slice(h1Index + 1))
    const descriptionRange = blocksRange(descriptionBlocks)
    if (descriptionRange) {
      this.regions.push({ range: descriptionRange, context: 'view-description' })
    }
    const description = descriptionRange
      ? text.slice(descriptionRange.start, descriptionRange.end).trim()
      : ''

    // Other H1 headings are ignored
    const allBlocks = [
      ...preamble,
      ...items.flatMap(item => item.kind === 'step' ? item.section.blocks : []),
      ...ignored,
    ]
    for (const block of allBlocks) {
      if (block !== h1 && block.node.type === 'heading' && block.node.depth === 1) {
        this.diagnostics.push({
          range: block.range,
          severity: 'warning',
          message: 'Only the first H1 (before the steps) is used as the view title, this heading is ignored',
          code: 'extra-h1',
        })
      }
    }

    // Steps and structure
    const builder = new StructureBuilder(this.diagnostics)
    for (const item of items) {
      if (item.kind === 'frontmatter') {
        const entries = parseYamlMap(text, item.yaml, this.diagnostics)
        if (entries) {
          processStructuralEntries(entries, builder, this.diagnostics)
        }
        continue
      }
      this.addStep(item.section, builder)
    }
    const { steps, placed } = builder.finish()

    // Refs
    this.classifyMarkdownRefs()
    this.refs.sort((a, b) => a.fullRange.start - b.fullRange.start)

    // Id
    const id = this.resolveId(frontmatter, h1, scan.lines[0] ?? { start: 0, end: 0 })

    const view: MarkdownDynamicView | null = id.valid
      ? {
        [c4._type]: 'dynamic',
        id: id.value as c4.ViewId,
        title,
        description: description !== '' ? { md: description } : null,
        ...(frontmatter?.order !== undefined && { order: frontmatter.order }),
        ...(frontmatter?.routing && { routing: frontmatter.routing }),
        tags: frontmatter?.tags ?? null,
        links: frontmatter?.links ?? null,
        steps,
        rules: [],
        variant: frontmatter?.variant,
      }
      : null

    const doc: MarkdownViewDocument = {
      uri: this.uri,
      view,
      idRange: id.range,
      diagnostics: this.diagnostics,
      refs: this.refs,
      steps: this.steps.filter(s => placed.has(s.astPath)),
    }
    extras.set(doc, { stepProps: this.stepProps })
    return doc
  }

  private resolveId(
    frontmatter: ViewFrontmatter | null,
    h1: Block | null,
    firstLine: TextRange,
  ): { value: string; range: TextRange; valid: boolean } {
    const fromFrontmatter = frontmatter?.id
    const range = fromFrontmatter?.range ?? h1?.range ?? { start: firstLine.start, end: firstLine.end }
    const value = fromFrontmatter?.value ?? viewIdFromUri(this.uri)
    const valid = VIEW_ID_RE.test(value)
    if (!valid) {
      this.diagnostics.push({
        range,
        severity: 'error',
        message: fromFrontmatter
          ? `Invalid view id "${value}"`
          : `Invalid view id "${value}" (from the file name), set a valid "id" in the frontmatter`,
        code: 'invalid-view-id',
      })
    }
    return { value, range, valid }
  }

  /**
   * Parses the step heading, returns null if it is not a valid step (error reported)
   */
  private parseHeading(block: Block, refs: readonly MarkdownRef[]): StepHeading | null {
    const result = parseStepHeading(
      this.text,
      block.contentRange ?? block.range,
      block.range,
      refs,
      isSetextHeading(this.text, block),
    )
    if (!result.ok) {
      this.diagnostics.push(result.diagnostic)
      return null
    }
    return result.heading
  }

  private addStep(section: StepSection, builder: StructureBuilder): void {
    const text = this.text
    const { headingBlock, heading } = section

    // Step properties: the first block is a `yaml` fence
    let blocks = section.blocks
    let props: ParsedStepProps | null = null
    const first = blocks[0]
    if (first && first.node.type === 'code' && first.node.lang === 'yaml') {
      blocks = blocks.slice(1)
      const entries = parseYamlMap(text, this.fenceContent(first), this.diagnostics)
      props = parseStepProps(text, entries ?? [], this.diagnostics)
    }

    const notesBlocks = trimTrailingBreaks(blocks)
    const notesRange = blocksRange(notesBlocks)
    const notes = notesRange ? text.slice(notesRange.start, notesRange.end).trim() : ''
    if (notesRange) {
      this.regions.push({ range: notesRange, context: 'step-notes' })
    }

    const source = heading.isBackward ? heading.right : heading.left
    const target = heading.isBackward ? heading.left : heading.right

    const astPath = builder.addStep(
      astPath =>
        c4.exact({
          source: source.target as c4.Fqn,
          target: target.target as c4.Fqn,
          // heading title wins
          title: heading.title ?? props?.props.title,
          kind: props?.props.kind,
          description: props?.props.description,
          technology: props?.props.technology,
          notes: notes !== '' ? { md: notes } : undefined,
          color: props?.props.color,
          line: props?.props.line,
          head: props?.props.head,
          tail: props?.props.tail,
          ...(heading.isBackward && { isBackward: true }),
          navigateTo: props?.props.navigateTo,
          astPath,
        }),
      headingBlock.range,
    )

    // Refs of the heading
    this.addRef(source, 'step-source')
    this.addRef(target, 'step-target')
    for (const ref of heading.titleRefs) {
      this.addRef(ref, 'step-props')
    }
    if (props) {
      this.refs.push(...props.refs)
    }

    if (astPath !== null) {
      const end = notesRange?.end ?? (blocks === section.blocks ? headingBlock.range.end : first!.range.end)
      this.steps.push({
        astPath,
        headingRange: headingBlock.range,
        range: { start: headingBlock.range.start, end },
      })
      if (props) {
        this.stepProps.set(astPath, props.ranges)
      }
    }
  }

  /**
   * Range of the content of a fenced code block (between the fences)
   */
  private fenceContent(block: Block): TextRange {
    const text = this.text
    const { start, end } = block.range
    const firstLineEnd = text.indexOf('\n', start)
    if (firstLineEnd < 0 || firstLineEnd >= end) {
      return { start: end, end }
    }
    const contentStart = firstLineEnd + 1
    // Closing fence is the last line, if it is a fence
    const lastLineStart = Math.max(text.lastIndexOf('\n', end - 1) + 1, contentStart)
    const lastLine = text.slice(lastLineStart, end)
    const contentEnd = lastLineStart > start && /^ {0,3}(`{3,}|~{3,})\s*$/.test(lastLine) ? lastLineStart : end
    return { start: contentStart, end: Math.max(contentStart, contentEnd) }
  }

  private addRef(ref: MarkdownRef, context: MarkdownRefContext): void {
    this.handledRefs.add(ref)
    if (ref.kind === 'unknown') {
      return
    }
    this.refs.push({
      kind: ref.kind,
      target: ref.target,
      range: ref.targetRange,
      fullRange: ref.range,
      context,
    })
  }

  private classifyMarkdownRefs(): void {
    for (const ref of this.markdownRefs) {
      if (this.handledRefs.has(ref)) {
        continue
      }
      if (ref.kind === 'unknown') {
        this.diagnostics.push({
          range: ref.range,
          severity: 'warning',
          message: `Unknown link namespace '${ref.namespace}'`,
          code: 'unknown-ref-namespace',
        })
        continue
      }
      const context = this.regions.find(region => contains(region.range, ref.range))?.context ?? 'prose'
      this.addRef(ref, context)
    }
  }
}

/**
 * Parses a `*.c4.md` document. Pure, synchronous, never throws.
 */
export function parseMarkdownView(text: string, uri: string): MarkdownViewDocument {
  try {
    return new Parser(text, uri).parse()
  } catch (e) {
    return {
      uri,
      view: null,
      idRange: { start: 0, end: 0 },
      diagnostics: [{
        range: { start: 0, end: Math.min(text.length, Math.max(0, text.indexOf('\n'))) },
        severity: 'error',
        message: `Failed to parse: ${e instanceof Error ? e.message : String(e)}`,
        code: 'internal-error',
      }],
      refs: [],
      steps: [],
    }
  }
}
