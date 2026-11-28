import type { LikeC4Model } from '@likec4/core/model'
import type { UnknownParsed } from '@likec4/core/types'
import type { CancellationToken, CompletionParams } from 'vscode-languageserver-protocol'
import type { LikeC4Services } from '../../module'
import type { MarkdownViewCompletionContext, OpenBlock } from './context'
import type { MarkdownViewLspDocument } from './document'
import { ThemeColors } from '@likec4/core/styles'
import { _type } from '@likec4/core/types'
import {
  type Position,
  CompletionItem,
  CompletionItemKind,
  CompletionList,
  InsertReplaceEdit,
} from 'vscode-languageserver-types'
import {
  ALT_BRANCH_KEYS,
  ARROW_TYPES,
  EDGE_ROUTINGS,
  LINE_TYPES,
  OPENER_KEYS,
  STEP_PROPS_KEYS,
  TRY_SECTION_KEYS,
  VIEW_KEYS,
  VIEW_VARIANTS,
} from '../../markdown-views/keys'
import { findCompletionContext } from './context'
import { getMarkdownViewDocument } from './document'

type RefContext = Extract<MarkdownViewCompletionContext, { kind: 'ref' }>
type KeyContext = Extract<MarkdownViewCompletionContext, { kind: 'key' }>
type ValueContext = Extract<MarkdownViewCompletionContext, { kind: 'value' }>

const ViewNamespace = 'view:'

/**
 * Keys with values to suggest: after inserting the key, the suggest widget is opened again
 */
const KeysWithValues = new Set(['variant', 'routing', 'kind', 'color', 'line', 'head', 'tail', 'navigateTo', 'end'])

const triggerSuggest = {
  title: 'Suggest',
  command: 'editor.action.triggerSuggest',
}

function viewTypeLabel(type: string): string {
  switch (type) {
    case 'dynamic':
      return 'dynamic view'
    case 'deployment':
      return 'deployment view'
    default:
      return 'view'
  }
}

/**
 * Completion in Markdown views (`*.c4.md`, experiment):
 * element and view refs (`[[fqn]]`, `[[view:id]]`) and keys/values of the YAML blocks
 * (view frontmatter, step properties, structural frontmatter).
 */
export class MarkdownViewCompletionProvider {
  constructor(protected services: LikeC4Services) {}

  async getCompletion(params: CompletionParams, cancelToken?: CancellationToken): Promise<CompletionList | null> {
    const doc = getMarkdownViewDocument(this.services, params.textDocument.uri)
    if (!doc) {
      return null
    }
    const offset = doc.textDocument.offsetAt(params.position)
    const context = findCompletionContext(doc.text, offset)
    if (!context) {
      return null
    }
    const model = () => this.services.likec4.ModelBuilder.parseModel(doc.projectId, cancelToken)
    switch (context.kind) {
      case 'ref':
        return this.completeRef(doc, context, params.position, await model())
      case 'key':
        return this.completeKey(doc, context, params.position)
      case 'value':
        return await this.completeValue(doc, context, params.position, model)
    }
  }

  /**
   * Same filtering as for refs in the DSL Markdown strings (see `LikeC4CompletionProvider.completionForMarkdownRef`):
   * candidates contain the typed text as a case-insensitive substring, `filterText` starts with the match
   * (VSCode fuzzy matching requires the first character at a word start), the list is incomplete.
   */
  protected completeRef(
    doc: MarkdownViewLspDocument,
    context: RefContext,
    position: Position,
    model: LikeC4Model<UnknownParsed> | null,
  ): CompletionList {
    const { textDocument } = doc
    const closing = context.needsClosing ? ']]' : ''
    const typed = context.typed.toLowerCase()
    const insert = { start: textDocument.positionAt(context.start), end: position }
    const replace = { start: insert.start, end: textDocument.positionAt(context.replaceEnd) }
    const items = [] as CompletionItem[]
    let rank = 0

    const accept = (key: string, kind: CompletionItemKind, detail: string | undefined) => {
      const matchAt = key.toLowerCase().indexOf(typed)
      if (matchAt < 0) {
        return
      }
      const matchRank = matchAt === 0 ? 0 : key[matchAt - 1] === '.' ? 1 : 2
      items.push({
        label: key,
        kind,
        ...(detail && { detail }),
        filterText: key.slice(matchAt),
        sortText: `${matchRank}_${String(rank++).padStart(6, '0')}`,
        textEdit: InsertReplaceEdit.create(key + closing, insert, replace),
        // Do not commit on space: it is regular text inside Markdown
        commitCharacters: [],
      })
    }

    if (context.ref === 'view') {
      for (const view of Object.values(model?.$data.views ?? {})) {
        const type = viewTypeLabel(view[_type])
        accept(view.id, CompletionItemKind.Module, view.title ? `${view.title} (${type})` : type)
      }
      return CompletionList.create(items, true)
    }

    for (const element of Object.values(model?.$data.elements ?? {})) {
      accept(element.id, CompletionItemKind.Class, element.title ? `${element.title} (${element.kind})` : element.kind)
    }
    if (ViewNamespace.startsWith(typed)) {
      const refInsert = { start: textDocument.positionAt(context.refStart), end: position }
      items.push({
        label: ViewNamespace,
        kind: CompletionItemKind.Keyword,
        detail: 'Link to a view',
        filterText: ViewNamespace,
        sortText: '9_',
        textEdit: InsertReplaceEdit.create(ViewNamespace, refInsert, { start: refInsert.start, end: replace.end }),
        commitCharacters: [],
        command: triggerSuggest,
      })
    }
    return CompletionList.create(items, true)
  }

  protected completeKey(doc: MarkdownViewLspDocument, context: KeyContext, position: Position): CompletionList {
    let keys: readonly string[]
    let kind: CompletionItemKind = CompletionItemKind.Property
    switch (context.region) {
      case 'view':
        keys = VIEW_KEYS.filter(key => !context.present.includes(key))
        break
      case 'props':
        keys = STEP_PROPS_KEYS.filter(key => !context.present.includes(key))
        break
      case 'structural':
        keys = structuralKeys(context.openBlocks)
        kind = CompletionItemKind.Keyword
        break
    }
    const { textDocument } = doc
    const insert = { start: textDocument.positionAt(context.start), end: position }
    const replace = { start: insert.start, end: textDocument.positionAt(context.replaceEnd) }
    const items = keys.map((key, index): CompletionItem => {
      const opensValues = context.withColon && KeysWithValues.has(key)
      return {
        label: key,
        kind,
        sortText: String(index).padStart(3, '0'),
        textEdit: InsertReplaceEdit.create(context.withColon ? `${key}: ` : key, insert, replace),
        ...(opensValues && { command: triggerSuggest }),
      }
    })
    return CompletionList.create(items, false)
  }

  protected async completeValue(
    doc: MarkdownViewLspDocument,
    context: ValueContext,
    position: Position,
    model: () => Promise<LikeC4Model<UnknownParsed> | null>,
  ): Promise<CompletionList | null> {
    const values = await this.valuesFor(doc, context, model)
    if (!values || values.length === 0) {
      return null
    }
    const { textDocument } = doc
    const insert = { start: textDocument.positionAt(context.start), end: position }
    const replace = { start: insert.start, end: textDocument.positionAt(context.replaceEnd) }
    const prefix = context.needsSpace ? ' ' : ''
    const items = values.map(({ value, detail }, index): CompletionItem => ({
      label: value,
      kind: CompletionItemKind.Value,
      ...(detail && { detail }),
      sortText: String(index).padStart(4, '0'),
      filterText: prefix + value,
      textEdit: InsertReplaceEdit.create(prefix + value, insert, replace),
    }))
    return CompletionList.create(items, false)
  }

  protected async valuesFor(
    doc: MarkdownViewLspDocument,
    context: ValueContext,
    model: () => Promise<LikeC4Model<UnknownParsed> | null>,
  ): Promise<Array<{ value: string; detail?: string }> | null> {
    const plain = (values: readonly string[]) => values.map(value => ({ value }))
    switch (`${context.region}:${context.key}`) {
      case 'view:variant':
        return plain(VIEW_VARIANTS)
      case 'view:routing':
        return plain(EDGE_ROUTINGS)
      case 'props:line':
        return plain(LINE_TYPES)
      case 'props:head':
      case 'props:tail':
        return plain(ARROW_TYPES)
      case 'props:color': {
        const custom = Object.keys((await model())?.$data.specification.customColors ?? {})
        return [
          ...ThemeColors.map(value => ({ value, detail: 'theme color' })),
          ...custom.map(value => ({ value, detail: 'custom color' })),
        ]
      }
      case 'props:kind':
        return plain(Object.keys((await model())?.$data.specification.relationships ?? {}))
      case 'props:navigateTo': {
        const ownId = doc.parsed.view?.id
        return Object.values((await model())?.$data.views ?? {})
          .filter(view => view[_type] === 'dynamic' && view.id !== ownId)
          .map(view => ({ value: view.id, ...(view.title && { detail: view.title }) }))
      }
      case 'structural:end':
        return plain([...new Set(context.openBlocks.map(b => b.key))])
      default:
        return null
    }
  }
}

/**
 * Keys allowed at this point of the structure (by the innermost open block), relevant ones first
 */
function structuralKeys(openBlocks: readonly OpenBlock[]): string[] {
  const innermost = openBlocks[0]?.key
  const branches: string[] = []
  switch (innermost) {
    case 'alt':
      branches.push(...ALT_BRANCH_KEYS)
      break
    case 'try':
      branches.push(...TRY_SECTION_KEYS)
      break
  }
  // Nested parallel blocks are not allowed
  const insidePar = innermost === 'par' || innermost === 'parallel'
  const openers = OPENER_KEYS.filter(key => !insidePar || (key !== 'par' && key !== 'parallel'))
  return [
    ...branches,
    ...(openBlocks.length > 0 ? ['end'] : []),
    ...openers,
  ]
}
