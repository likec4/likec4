import type {
  CancellationToken,
  Position,
  Range,
  RenameParams,
  TextDocumentPositionParams,
} from 'vscode-languageserver'
import type { LikeC4Services } from '../module'
import { type LangiumDocument, type MaybePromise, CstUtils } from 'langium'
import { DefaultRenameProvider } from 'langium/lsp'
import { type TextEdit, type WorkspaceEdit, TextEdit as TextEditFactory } from 'vscode-languageserver-types'
import { ast } from '../ast'
import { projectIdFrom } from '../utils'

export class LikeC4RenameProvider extends DefaultRenameProvider {
  protected readonly likec4Services: LikeC4Services

  constructor(services: LikeC4Services) {
    super(services)
    this.likec4Services = services
  }

  override prepareRename(
    document: LangiumDocument,
    params: TextDocumentPositionParams,
    cancelToken?: CancellationToken,
  ): MaybePromise<Range | undefined> {
    if (this.isDeclaredInConfig(document, params.position)) {
      return undefined
    }
    return super.prepareRename(document, params, cancelToken)
  }

  /**
   * The name of a project and the name of a dependency are declared in a config.
   * For linking they are in a project manifest, a document kept in memory, and a rename
   * would edit that document and not the config.
   */
  protected isDeclaredInConfig(document: LangiumDocument, position: Position): boolean {
    const rootNode = document.parseResult.value.$cstNode
    if (!rootNode) {
      return false
    }
    // the same node the default rename takes
    const leafNode = CstUtils.findDeclarationNodeAtOffset(
      rootNode,
      document.textDocument.offsetAt(position),
      this.grammarConfig.nameRegexp,
    )
    return !!leafNode && this.references.findDeclarations(leafNode)
      .some(target => ast.isProjectManifest(target) || ast.isProjectDependency(target))
  }

  /**
   * An inline-declared tag is both a declaration and a reference, and when the same
   * inline tag appears across multiple documents each document's first use is exported
   * (with other documents prioritized in scope). Collect references across all
   * project-level inline declarations for that tag and deduplicate overlapping ranges.
   * Non-tag symbols delegate directly to {@link DefaultRenameProvider.rename}.
   */
  override async rename(
    document: LangiumDocument,
    params: RenameParams,
    cancelToken?: CancellationToken,
  ): Promise<WorkspaceEdit | undefined> {
    if (this.isDeclaredInConfig(document, params.position)) {
      return undefined
    }
    const rootNode = document.parseResult.value.$cstNode
    const offset = document.textDocument.offsetAt(params.position)
    const leafNode = rootNode ? CstUtils.findLeafNodeAtOffset(rootNode, offset) : undefined
    if (!leafNode) {
      return super.rename(document, params, cancelToken)
    }

    const targets = this.references.findDeclarations(leafNode)
    const inlineTagTarget = targets.find(ast.isTagRef)
    if (!inlineTagTarget) {
      return super.rename(document, params, cancelToken)
    }

    const tagName = this.nameProvider.getName(inlineTagTarget)
    if (!tagName) {
      return super.rename(document, params, cancelToken)
    }

    const projectId = projectIdFrom(inlineTagTarget)
    const indexManager = this.likec4Services.shared.workspace.IndexManager
    const documents = this.likec4Services.shared.workspace.LangiumDocuments
    const astNodeLocator = this.likec4Services.workspace.AstNodeLocator

    const declNodes = new Set<ast.TagRef>([inlineTagTarget])
    for (const desc of indexManager.projectElements(projectId, ast.TagRef.$type)) {
      if (desc.name !== tagName) {
        continue
      }
      if (desc.node && ast.isTagRef(desc.node)) {
        declNodes.add(desc.node)
        continue
      }
      const targetDoc = documents.getDocument(desc.documentUri)
      const located = targetDoc ? astNodeLocator.getAstNode(targetDoc.parseResult.value, desc.path) : undefined
      if (located && ast.isTagRef(located)) {
        declNodes.add(located)
      }
    }

    const changes: Record<string, TextEdit[]> = {}
    const seenByUri = new Map<string, Set<string>>()

    const addEdit = (uri: string, edit: TextEdit) => {
      let seen = seenByUri.get(uri)
      if (!seen) {
        seen = new Set()
        seenByUri.set(uri, seen)
      }
      const { start, end } = edit.range
      const key = `${start.line}:${start.character}-${end.line}:${end.character}`
      if (seen.has(key)) {
        return
      }
      seen.add(key)
      ;(changes[uri] ??= []).push(edit)
    }

    for (const decl of declNodes) {
      const refs = this.references.findReferences(decl, { includeDeclaration: true })
      for (const ref of refs) {
        addEdit(ref.sourceUri.toString(), TextEditFactory.replace(ref.segment.range, params.newName))
      }
    }

    return Object.keys(changes).length > 0 ? { changes } : undefined
  }
}
