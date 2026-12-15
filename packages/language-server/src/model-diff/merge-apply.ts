import type { AstNode, LangiumDocument } from 'langium'
import type { Range } from 'vscode-languageserver-types'
import type { DocumentEdits } from './text-edits'
import { AstUtils } from 'langium'
import { type LikeC4LangiumDocument, ast } from '../ast'
import { streamImports } from '../model/parser/ImportsParser'
import { importsRef } from '../utils/fqnRef'

const Indent = '  '

interface Source {
  document: LangiumDocument
  text: string
}

function sourceOf(node: AstNode): Source {
  const document = AstUtils.getDocument(node)
  return { document, text: document.textDocument.getText() }
}

function lineStart(text: string, offset: number): number {
  return text.lastIndexOf('\n', offset - 1) + 1
}

function nextLineStart(text: string, offset: number): number {
  const index = text.indexOf('\n', offset)
  return index === -1 ? text.length : index + 1
}

function indentAt(text: string, offset: number): string {
  return /^[ \t]*/.exec(text.slice(lineStart(text, offset), offset))?.[0] ?? ''
}

function isFirstOnLine(text: string, offset: number): boolean {
  return text.slice(lineStart(text, offset), offset).trim() === ''
}

function isLastOnLine(text: string, offset: number): boolean {
  return text.slice(offset, nextLineStart(text, offset)).trim() === ''
}

/**
 * Source lines of the node, with the indent of the node replaced by `indent`.
 */
function linesOf(node: AstNode, indent: string): string[] {
  const cst = node.$cstNode
  if (!cst) {
    return []
  }
  const nodeIndent = indentAt(sourceOf(node).text, cst.offset)
  return cst.text.split('\n').map((line, index) => {
    const stripped = index === 0 ? line : line.startsWith(nodeIndent) ? line.slice(nodeIndent.length) : line.trimStart()
    return stripped.trim() === '' ? '' : indent + stripped
  })
}

class Inserter {
  constructor(private edits: DocumentEdits, private source: Source) {}

  at(offset: number, newText: string): void {
    const position = this.source.document.textDocument.positionAt(offset)
    this.edits.add(this.source.document, { range: { start: position, end: position }, newText })
  }

  /**
   * Inserts lines after the offset: on the next line if the offset ends its line, otherwise on new lines in place.
   */
  linesAfter(offset: number, lines: string[]): void {
    const { text } = this.source
    if (!isLastOnLine(text, offset)) {
      this.at(offset, '\n' + lines.join('\n') + '\n' + indentAt(text, offset))
      return
    }
    const position = nextLineStart(text, offset)
    const needsNewline = position === text.length && !text.endsWith('\n')
    this.at(position, (needsNewline ? '\n' : '') + lines.join('\n') + (needsNewline ? '' : '\n'))
  }

  /**
   * Inserts lines before the offset: on the previous line if the offset starts its line, otherwise on new lines in place.
   */
  linesBefore(offset: number, lines: string[]): void {
    const { text } = this.source
    if (isFirstOnLine(text, offset)) {
      this.at(lineStart(text, offset), lines.join('\n') + '\n')
    } else {
      this.at(offset, '\n' + lines.join('\n') + '\n' + indentAt(text, offset))
    }
  }
}

/**
 * Indent of the content of a block: the indent of its first item, or the block indent plus two spaces.
 */
function contentIndent(text: string, blockOffset: number, items: ReadonlyArray<AstNode>): string {
  const first = items.find(item => item.$cstNode && isFirstOnLine(text, item.$cstNode.offset))
  return first?.$cstNode ? indentAt(text, first.$cstNode.offset) : indentAt(text, blockOffset) + Indent
}

function tagsOf(tags: ast.Tags | undefined): ast.TagRef[] {
  return tags ? AstUtils.streamAst(tags).filter(ast.isTagRef).toArray() : []
}

function tagName(tag: ast.TagRef): string {
  return tag.$cstNode?.text ?? `#${tag.tag.$refText}`
}

function metadataLines(metadata: ast.MetadataBody, indent: string): string[] {
  const lines = linesOf(metadata, indent)
  const first = lines[0]
  if (first !== undefined && !first.trimStart().startsWith('metadata')) {
    lines[0] = indent + 'metadata ' + first.trimStart()
  }
  return lines
}

/**
 * Merges the content of `extend` into the element definition:
 * tags and props (links, metadata) go to the head of the body, children to the end.
 * Tags and links that the element already has are skipped, metadata keys override existing ones.
 */
function mergeIntoElement(edits: DocumentEdits, target: ast.Element, extend: ast.ExtendElement): void {
  const cst = target.$cstNode
  if (!cst) {
    return
  }
  const source = sourceOf(target)
  const { text } = source
  const insert = new Inserter(edits, source)
  const body = target.body
  const bodyItems = body ? [...(body.tags ? [body.tags] : []), ...body.props, ...body.elements] : []
  const indent = contentIndent(text, cst.offset, bodyItems)

  const existingTags = new Set(tagsOf(body?.tags).map(tagName))
  const tags = tagsOf(extend.body.tags).map(tagName).filter(tag => !existingTags.has(tag))

  const existingLinks = (body?.props ?? []).filter(ast.isLinkProperty)
  const links = extend.body.props
    .filter(ast.isLinkProperty)
    .filter(link => !existingLinks.some(l => l.value === link.value && l.title === link.title))
  const propLines = links.flatMap(link => linesOf(link, indent))

  const metadata = extend.body.props.find(ast.isMetadataBody)
  const targetMetadata = body?.props.find(ast.isMetadataBody)
  if (metadata && !targetMetadata) {
    propLines.push(...metadataLines(metadata, indent))
  }

  const childLines = extend.body.elements.flatMap(child => linesOf(child, indent))

  if (!body?.$cstNode) {
    const lines = [...(tags.length > 0 ? [indent + tags.join(' ')] : []), ...propLines, ...childLines]
    if (lines.length > 0) {
      insert.at(cst.end, ' {\n' + lines.join('\n') + '\n' + indentAt(text, cst.offset) + '}')
    }
    return
  }
  const open = body.$cstNode.offset
  const close = body.$cstNode.end - 1

  if (tags.length > 0) {
    const lastTag = tagsOf(body.tags).at(-1)?.$cstNode
    if (lastTag) {
      const separator = body.tags?.$cstNode?.text.includes(',') ? ', ' : ' '
      insert.at(lastTag.end, separator + tags.join(separator))
    } else {
      insert.linesAfter(open + 1, [indent + tags.join(' ')])
    }
  }

  if (propLines.length > 0) {
    const lastProp = body.props.at(-1)?.$cstNode
    const firstChild = body.elements[0]?.$cstNode
    const tagsEnd = body.tags?.$cstNode?.end
    switch (true) {
      case !!lastProp:
        insert.linesAfter(lastProp.end, propLines)
        break
      case !!firstChild:
        insert.linesBefore(firstChild.offset, propLines)
        break
      case tagsEnd !== undefined:
        insert.linesAfter(tagsEnd, propLines)
        break
      default:
        insert.linesBefore(close, propLines)
    }
  }

  if (metadata && targetMetadata?.$cstNode) {
    mergeMetadata(edits, insert, text, targetMetadata, metadata)
  }

  if (childLines.length > 0) {
    insert.linesBefore(close, childLines)
  }
}

function mergeMetadata(
  edits: DocumentEdits,
  insert: Inserter,
  text: string,
  target: ast.MetadataBody,
  metadata: ast.MetadataBody,
): void {
  const targetCst = target.$cstNode!
  const indent = contentIndent(text, targetCst.offset, target.props)
  const added: string[] = []
  for (const attribute of metadata.props) {
    const existing = target.props.find(a => a.key === attribute.key)
    if (existing) {
      edits.replaceNode(existing, attribute.$cstNode?.text ?? '')
    } else {
      added.push(...linesOf(attribute, indent))
    }
  }
  if (added.length > 0) {
    insert.linesBefore(targetCst.end - 1, added)
  }
}

/**
 * Model block that defines the node (for elements added by a diff: the block of the extended element).
 * Only returns a model block belonging to one of the given project documents.
 */
function modelBlockOf(
  node: AstNode | undefined,
  projectDocs: ReadonlySet<LangiumDocument>,
): ast.Model | undefined {
  for (let current = node; current; current = current.$container) {
    if (ast.isModel(current)) {
      return projectDocs.has(AstUtils.getDocument(current)) ? current : undefined
    }
    if (ast.isExtendElement(current)) {
      return modelBlockOf(current.element.el.ref, projectDocs)
    }
    if (ast.isModelDiff(current)) {
      return undefined
    }
  }
  return undefined
}

function collectImportedRefs(node: AstNode, target: Map<string, Set<string>>): void {
  for (const child of AstUtils.streamAllContents(node)) {
    if (!ast.isFqnRef(child)) {
      continue
    }
    const imported = importsRef(child)
    if (!imported) {
      continue
    }
    const container = AstUtils.getContainerOfType(imported, ast.isImportsFromPoject)
    if (!container) {
      continue
    }
    let names = target.get(container.project)
    if (!names) {
      names = new Set()
      target.set(container.project, names)
    }
    names.add(imported.imported.$refText)
  }
}

/**
 * Quotes a project name for an import statement.
 * Escapes the quote character and backslashes, as the `String` terminal reads them.
 */
function importProjectLiteral(project: string): string {
  return `'${project.replaceAll('\\', '\\\\').replaceAll('\'', '\\\'')}'`
}

interface ImportContext {
  localRoots: ReadonlySet<string>
  relativePath: (doc: LangiumDocument) => string
  errors: string[] | undefined
}

function importContextOf(
  documents: ReadonlyArray<LikeC4LangiumDocument>,
  options?: MergeApplyOptions,
): ImportContext {
  const localRoots = new Set(
    documents.flatMap(doc =>
      doc.parseResult.value.models.flatMap(model => model.elements.filter(ast.isElement).map(el => el.name))
    ),
  )
  return {
    localRoots,
    relativePath: options?.relativePath ?? defaultRelativePath,
    errors: options?.errors,
  }
}

/**
 * An imported name must not hide a root element of the project, so the apply is refused instead.
 */
function isShadowing(
  name: string,
  targetDoc: LikeC4LangiumDocument,
  project: string,
  context: ImportContext,
): boolean {
  if (!context.localRoots.has(name)) {
    return false
  }
  context.errors?.push(
    `Cannot import "${name}" from "${project}" into "${
      context.relativePath(targetDoc)
    }": the project already defines a root element with this name`,
  )
  return true
}

function ensureDocumentImports(
  edits: DocumentEdits,
  targetDoc: LikeC4LangiumDocument,
  needed: ReadonlyMap<string, ReadonlySet<string>>,
  context: ImportContext,
): void {
  if (needed.size === 0) {
    return
  }
  const existingByProject = new Map<string, Set<string>>()
  for (const [project, imported] of streamImports(targetDoc)) {
    let set = existingByProject.get(project)
    if (!set) {
      set = new Set()
      existingByProject.set(project, set)
    }
    set.add(imported.imported.$refText)
  }

  const existingStatements = targetDoc.parseResult.value.imports ?? []
  const newLines: string[] = []
  const source: Source = { document: targetDoc, text: targetDoc.textDocument.getText() }
  const insert = new Inserter(edits, source)

  for (const [project, names] of needed) {
    const already = existingByProject.get(project)
    const missing = [...names].filter(name => !already?.has(name))
      .filter(name => !isShadowing(name, targetDoc, project, context))
    if (missing.length === 0) {
      continue
    }
    const stmt = existingStatements.find(s => s.project === project)
    if (stmt?.imports?.$cstNode) {
      insert.at(stmt.imports.$cstNode.end, `, ${missing.join(', ')}`)
    } else {
      newLines.push(`import { ${missing.join(', ')} } from ${importProjectLiteral(project)}`)
    }
  }

  if (newLines.length > 0) {
    const lastImport = existingStatements.at(-1)?.$cstNode
    if (lastImport) {
      insert.linesAfter(lastImport.end, newLines)
    } else {
      insert.at(0, newLines.join('\n') + '\n')
    }
  }
}

/**
 * Deletes `import { ... } from '...'` statements in `diffDoc` that were only used by the removed diffs.
 */
export function pruneUnusedDiffImports(
  edits: DocumentEdits,
  diffDoc: LikeC4LangiumDocument,
  removedDiffs: ReadonlySet<ast.ModelDiff>,
  keptNodes: ReadonlyArray<AstNode>,
): void {
  const statements = diffDoc.parseResult.value.imports ?? []
  if (statements.length === 0) {
    return
  }
  const usedOutside = new Set<ast.ImportsFromPoject>()
  const markUsed = (root: AstNode) => {
    for (const child of AstUtils.streamAllContents(root)) {
      if (!ast.isFqnRef(child)) {
        continue
      }
      const imported = importsRef(child)
      const container = imported && AstUtils.getContainerOfType(imported, ast.isImportsFromPoject)
      if (container && AstUtils.getDocument(container) === diffDoc) {
        usedOutside.add(container)
      }
    }
  }
  for (const kept of keptNodes) {
    markUsed(kept)
  }
  const root = diffDoc.parseResult.value
  for (const child of AstUtils.streamContents(root)) {
    if (ast.isModelDiff(child) && removedDiffs.has(child)) {
      continue
    }
    if (ast.isImportsFromPoject(child)) {
      continue
    }
    markUsed(child)
  }
  for (const stmt of statements) {
    if (!usedOutside.has(stmt)) {
      edits.deleteNode(stmt)
    }
  }
}

export interface MergeApplyOptions {
  isProtected?: (doc: LangiumDocument) => boolean
  relativePath?: (doc: LangiumDocument) => string
  defaultModelFile?: string | undefined
  defaultViewsFile?: string | undefined
  errors?: string[] | undefined
}

function normalizeRelativePath(value: string): string {
  return value.replaceAll('\\', '/').replace(/^\.\//, '').replace(/^\/+/, '')
}

function defaultRelativePath(doc: LangiumDocument): string {
  return doc.uri.path.split('/').at(-1) ?? doc.uri.path
}

/**
 * Resolves the destination model block for items that do not merge into an existing element.
 * Fails safely if multiple non-protected files contain model blocks and `defaultModelFile` is not set.
 */
function resolveMainModelBlock(
  documents: ReadonlyArray<LikeC4LangiumDocument>,
  options?: MergeApplyOptions,
): ast.Model | undefined {
  const isProtected = options?.isProtected ?? (() => false)
  const relPath = options?.relativePath ?? defaultRelativePath
  const errors = options?.errors

  if (options?.defaultModelFile) {
    const target = normalizeRelativePath(options.defaultModelFile)
    const doc = documents.find(d => normalizeRelativePath(relPath(d)) === target)
    if (!doc) {
      errors?.push(`Configured modelDiffs.defaultModelFile "${options.defaultModelFile}" was not found in project`)
      return undefined
    }
    if (isProtected(doc)) {
      errors?.push(
        `Configured modelDiffs.defaultModelFile "${options.defaultModelFile}" is protected by modelDiffs.excludeFromApply`,
      )
      return undefined
    }
    const blocks = doc.parseResult.value.models
    if (blocks.length === 0) {
      errors?.push(`Configured modelDiffs.defaultModelFile "${options.defaultModelFile}" has no model block`)
      return undefined
    }
    const rootElements = (block: ast.Model) => block.elements.filter(ast.isElement).length
    return blocks.reduce<ast.Model | undefined>(
      (best, block) => (!best || rootElements(block) > rootElements(best) ? block : best),
      undefined,
    )
  }

  const docsWithModel = documents.filter(doc => doc.parseResult.value.models.length > 0)
  const eligible = docsWithModel.filter(doc => !isProtected(doc))
  if (eligible.length === 0) {
    if (docsWithModel.length > 0) {
      errors?.push(
        'All candidate model files are protected by modelDiffs.excludeFromApply. Configure modelDiffs.defaultModelFile.',
      )
    }
    return undefined
  }
  if (eligible.length > 1) {
    const candidates = eligible.map(relPath).sort().join(', ')
    errors?.push(
      `Ambiguous model destination: multiple files contain model blocks (${candidates}). Configure modelDiffs.defaultModelFile.`,
    )
    return undefined
  }
  const blocks = eligible[0]!.parseResult.value.models
  const rootElements = (block: ast.Model) => block.elements.filter(ast.isElement).length
  return blocks.reduce<ast.Model | undefined>(
    (best, block) => (!best || rootElements(block) > rootElements(best) ? block : best),
    undefined,
  )
}

function appendToModel(edits: DocumentEdits, model: ast.Model, item: AstNode): void {
  const cst = model.$cstNode
  if (!cst) {
    return
  }
  const source = sourceOf(model)
  const insert = new Inserter(edits, source)
  const indent = contentIndent(source.text, cst.offset, model.elements)
  const lines = linesOf(item, indent)
  const lastElement = model.elements.filter(ast.isElement).at(-1)?.$cstNode
  if (ast.isElement(item) && lastElement) {
    insert.linesAfter(lastElement.end, ['', ...lines])
  } else {
    insert.linesBefore(cst.end - 1, lines)
  }
}

/**
 * Items of a merge that stay in the diff document, with the text that replaces the diff.
 */
export interface MergeResult {
  /** Items with no destination block. They are written as text in place of the diff. */
  unmerged: AstNode[]
  /** Merged items whose destination is the diff document. Their imports must stay in that document. */
  mergedIntoDiff: AstNode[]
}

/**
 * Adds edits that merge the `add` blocks of the diff into the model:
 * - `extend` of an existing element: into the element definition
 * - relations: into the model block that defines the root of the source
 * - other items (new root elements, `extend` of relations or of elements added by diffs): into the main model block
 */
export function mergeDiffAdds(
  edits: DocumentEdits,
  diff: ast.ModelDiff,
  documents: ReadonlyArray<LikeC4LangiumDocument>,
  options?: MergeApplyOptions,
): MergeResult {
  const projectDocs = new Set<LangiumDocument>(documents)
  const diffDoc = AstUtils.getDocument(diff)
  const isProtected = options?.isProtected ?? (() => false)
  const relPath = options?.relativePath ?? defaultRelativePath
  const errors = options?.errors
  const importContext = importContextOf(documents, options)

  let resolvedMainBlock: ast.Model | undefined | null = null
  const getMainBlock = (): ast.Model | undefined => {
    if (resolvedMainBlock === null) {
      resolvedMainBlock = resolveMainModelBlock(documents, options)
    }
    return resolvedMainBlock
  }

  const result: MergeResult = { unmerged: [], mergedIntoDiff: [] }
  const importsByDoc = new Map<LikeC4LangiumDocument, Map<string, Set<string>>>()
  const recordImports = (targetNode: AstNode, item: AstNode) => {
    const doc = AstUtils.getDocument(targetNode) as LikeC4LangiumDocument
    let map = importsByDoc.get(doc)
    if (!map) {
      map = new Map()
      importsByDoc.set(doc, map)
    }
    collectImportedRefs(item, map)
    if (doc === diffDoc) {
      result.mergedIntoDiff.push(item)
    }
  }
  const toModel = (model: ast.Model | undefined, item: AstNode) => {
    if (model) {
      appendToModel(edits, model, item)
      recordImports(model, item)
    } else {
      result.unmerged.push(item)
    }
  }
  for (const item of diff.adds.flatMap(add => add.elements)) {
    const extended = ast.isExtendElement(item) ? item.element.el.ref : undefined
    switch (true) {
      case ast.isExtendElement(item) && ast.isElement(extended)
        && projectDocs.has(AstUtils.getDocument(extended))
        && !AstUtils.hasContainerOfType(extended, ast.isModelDiff): {
        const targetDoc = AstUtils.getDocument(extended)
        if (isProtected(targetDoc)) {
          errors?.push(
            `Cannot modify protected file "${relPath(targetDoc)}" (matched by modelDiffs.excludeFromApply)`,
          )
          break
        }
        mergeIntoElement(edits, extended, item)
        recordImports(extended, item)
        break
      }
      case ast.isRelation(item): {
        const sourceBlock = modelBlockOf(item.source?.value.ref, projectDocs)
        const eligibleSourceBlock = sourceBlock && !isProtected(AstUtils.getDocument(sourceBlock))
          ? sourceBlock
          : undefined
        toModel(eligibleSourceBlock ?? getMainBlock(), item)
        break
      }
      default:
        toModel(getMainBlock(), item)
    }
  }
  for (const [doc, needed] of importsByDoc) {
    ensureDocumentImports(edits, doc, needed, importContext)
  }
  return result
}

/**
 * Resolves the destination unfoldered views block.
 * Fails safely if multiple non-protected files contain unfoldered views blocks and `defaultViewsFile` is not set.
 */
function resolveMainViewsBlock(
  documents: ReadonlyArray<LikeC4LangiumDocument>,
  options?: MergeApplyOptions,
): ast.ModelViews | undefined {
  const isProtected = options?.isProtected ?? (() => false)
  const relPath = options?.relativePath ?? defaultRelativePath
  const errors = options?.errors

  if (options?.defaultViewsFile) {
    const target = normalizeRelativePath(options.defaultViewsFile)
    const doc = documents.find(d => normalizeRelativePath(relPath(d)) === target)
    if (!doc) {
      errors?.push(`Configured modelDiffs.defaultViewsFile "${options.defaultViewsFile}" was not found in project`)
      return undefined
    }
    if (isProtected(doc)) {
      errors?.push(
        `Configured modelDiffs.defaultViewsFile "${options.defaultViewsFile}" is protected by modelDiffs.excludeFromApply`,
      )
      return undefined
    }
    const blocks = doc.parseResult.value.views.filter(block => !block.folder?.trim())
    if (blocks.length === 0) {
      errors?.push(
        `Configured modelDiffs.defaultViewsFile "${options.defaultViewsFile}" has no unfoldered views block`,
      )
      return undefined
    }
    return blocks.reduce<ast.ModelViews | undefined>(
      (best, block) => (!best || block.views.length > best.views.length ? block : best),
      undefined,
    )
  }

  const docsWithViews = documents.filter(doc => doc.parseResult.value.views.some(block => !block.folder?.trim()))
  const eligible = docsWithViews.filter(doc => !isProtected(doc))
  if (eligible.length === 0) {
    if (docsWithViews.length > 0) {
      errors?.push(
        'All candidate views files are protected by modelDiffs.excludeFromApply. Configure modelDiffs.defaultViewsFile.',
      )
    }
    return undefined
  }
  if (eligible.length > 1) {
    const candidates = eligible.map(relPath).sort().join(', ')
    errors?.push(
      `Ambiguous views destination: multiple files contain unfoldered views blocks (${candidates}). Configure modelDiffs.defaultViewsFile.`,
    )
    return undefined
  }
  const blocks = eligible[0]!.parseResult.value.views.filter(block => !block.folder?.trim())
  return blocks.reduce<ast.ModelViews | undefined>(
    (best, block) => (!best || block.views.length > best.views.length ? block : best),
    undefined,
  )
}

function appendToViews(edits: DocumentEdits, block: ast.ModelViews, view: AstNode): void {
  const cst = block.$cstNode
  if (!cst) {
    return
  }
  const source = sourceOf(block)
  const insert = new Inserter(edits, source)
  const indent = contentIndent(source.text, cst.offset, block.views)
  const lines = linesOf(view, indent)
  const last = block.views.at(-1)?.$cstNode
  if (last) {
    insert.linesAfter(last.end, ['', ...lines])
  } else {
    insert.linesBefore(cst.end - 1, lines)
  }
}

/**
 * Adds edits that move the dynamic views of the diff into a `views` block.
 */
export function mergeDiffViews(
  edits: DocumentEdits,
  diff: ast.ModelDiff,
  documents: ReadonlyArray<LikeC4LangiumDocument>,
  options?: MergeApplyOptions,
): MergeResult {
  const views = diff.viewBlocks.flatMap(block => block.views)
  const result: MergeResult = { unmerged: [], mergedIntoDiff: [] }
  if (views.length === 0) {
    return result
  }
  const block = resolveMainViewsBlock(documents, options)
  if (!block) {
    result.unmerged.push(...views)
    return result
  }
  const blockDoc = AstUtils.getDocument(block) as LikeC4LangiumDocument
  const needed = new Map<string, Set<string>>()
  for (const view of views) {
    appendToViews(edits, block, view)
    collectImportedRefs(view, needed)
    if (blockDoc === AstUtils.getDocument(diff)) {
      result.mergedIntoDiff.push(view)
    }
  }
  if (needed.size > 0) {
    ensureDocumentImports(edits, blockDoc, needed, importContextOf(documents, options))
  }
  return result
}

/**
 * Views block with the items (used when there is no views block to merge them into).
 */
export function viewsBlockWith(items: ReadonlyArray<AstNode>): string {
  const lines = items.flatMap((item, index) => [...(index > 0 ? [''] : []), ...linesOf(item, Indent)])
  return `views {\n${lines.join('\n')}\n}\n`
}

/**
 * Model block with the items (used when there is no model block to merge them into).
 */
export function modelBlockWith(items: ReadonlyArray<AstNode>): string {
  const lines = items.flatMap((item, index) => [...(index > 0 ? [''] : []), ...linesOf(item, Indent)])
  return `model {\n${lines.join('\n')}\n}\n`
}

/**
 * Range of the diff with the comment lines right above it.
 */
export function diffRange(diff: ast.ModelDiff): Range | undefined {
  const cst = diff.$cstNode
  if (!cst) {
    return undefined
  }
  const { document, text } = sourceOf(diff)
  let start = cst.offset
  if (isFirstOnLine(text, start)) {
    start = lineStart(text, start)
    while (start > 0) {
      const previous = lineStart(text, start - 1)
      const line = text.slice(previous, start - 1).trim()
      if (!line.startsWith('//') && !line.startsWith('/*') && !line.startsWith('*')) {
        break
      }
      start = previous
    }
  }
  const end = isLastOnLine(text, cst.end) ? nextLineStart(text, cst.end) : cst.end
  return {
    start: document.textDocument.positionAt(start),
    end: document.textDocument.positionAt(end),
  }
}
