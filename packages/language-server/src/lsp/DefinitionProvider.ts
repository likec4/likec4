import type { DefinitionParams } from 'vscode-languageserver'
import type { LikeC4Services } from '../module'
import { isLikeC4JsonConfig } from '@likec4/config'
import { Fqn } from '@likec4/core/types'
import {
  type AstNodeDescription,
  type AstNodeLocator,
  type CstNode,
  type LangiumDocument,
  type LangiumDocuments,
  type MaybePromise,
  type URI,
  CstUtils,
  interruptAndCheck,
  isOperationCancelled,
  TextDocument,
} from 'langium'
import { DefaultDefinitionProvider } from 'langium/lsp'
import { type Range, CancellationToken, LocationLink } from 'vscode-languageserver'
import { ast } from '../ast'
import { type DocumentMarkdownRef, importedProjectName, markdownRefsOf, projectIdFrom } from '../utils'

/**
 * Adds go to definition for:
 * - element and view refs in Markdown values (`[[cloud.api]]`, `[[view:index]]`),
 * - the project name of an import, it leads to the config of the project.
 *
 * Everything else is handled by the default provider.
 */
export class LikeC4DefinitionProvider extends DefaultDefinitionProvider {
  protected readonly langiumDocuments: LangiumDocuments
  protected readonly astNodeLocator: AstNodeLocator

  constructor(protected services: LikeC4Services) {
    super(services)
    this.langiumDocuments = services.shared.workspace.LangiumDocuments
    this.astNodeLocator = services.workspace.AstNodeLocator
  }

  override getDefinition(
    document: LangiumDocument,
    params: DefinitionParams,
    cancelToken?: CancellationToken,
  ): MaybePromise<LocationLink[] | undefined> {
    const ref = this.findMarkdownRef(document, params)
    if (ref) {
      const links = this.markdownRefLinks(document, ref)
      return links.length > 0 ? links : undefined
    }
    const importedProject = this.findImportedProject(document, params)
    if (importedProject) {
      return this.importedProjectLinks(document, importedProject, cancelToken)
    }
    return super.getDefinition(document, params, cancelToken)
  }

  /**
   * Finds the project name of an import under the cursor
   */
  protected findImportedProject(document: LangiumDocument, params: DefinitionParams): CstNode | undefined {
    const root = document.parseResult.value.$cstNode
    if (!root) {
      return undefined
    }
    const leaf = CstUtils.findLeafNodeAtOffset(root, document.textDocument.offsetAt(params.position))
    return leaf && ast.isImportsFromPoject(leaf.astNode) && leaf.tokenType.name === 'String' ? leaf : undefined
  }

  /**
   * The project name of an import is linked to a document that the language server keeps in memory
   * (see `projectManifestUri`), nobody can open it. The name is declared in a config:
   * - a name from `dependencies` of the importing project, in the config of this project,
   * - the name of a project, in the config of that project.
   *
   * The default project has no config, so there is nowhere to go.
   */
  protected async importedProjectLinks(
    document: LangiumDocument,
    source: CstNode,
    cancelToken?: CancellationToken,
  ): Promise<LocationLink[] | undefined> {
    const imports = source.astNode
    if (!ast.isImportsFromPoject(imports)) {
      return undefined
    }
    const name = importedProjectName(imports)
    const consumer = this.services.shared.workspace.ProjectsManager.ownerOf(document)
    const isDependency = ast.isProjectDependency(imports.project?.ref)
    const declaredIn = isDependency ? consumer : (name ? consumer.dependency(name) : undefined)
    if (!name || !declaredIn || declaredIn.isDefault) {
      return undefined
    }
    const range = await this.rangeInConfig(
      declaredIn.configUri,
      isDependency ? ['dependencies', name] : ['name'],
      cancelToken,
    )
    return [LocationLink.create(declaredIn.configUri.toString(), range, range, source.range)]
  }

  /**
   * The range of the key at the path in a JSON config, the start of the file if it is not found.
   *
   * A search in the text and not a parser: a config may have comments, and it may be a script,
   * where the start of the file is as far as we go.
   *
   * The file system does not take a cancellation token, so it is checked before and after the read:
   * a request is cancelled when the cursor moves on, and it is sent again on every hover with a modifier.
   */
  protected async rangeInConfig(
    configUri: URI,
    path: [string] | [string, string],
    cancelToken: CancellationToken = CancellationToken.None,
  ): Promise<Range> {
    const start: Range = { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }
    if (!isLikeC4JsonConfig(configUri.path)) {
      return start
    }
    try {
      await interruptAndCheck(cancelToken)
      const text = await this.services.shared.workspace.FileSystemProvider.readFile(configUri)
      await interruptAndCheck(cancelToken)
      let from = 0
      let found: { start: number; end: number } | undefined
      for (const key of path) {
        found = findKey(text, key, from)
        if (!found) {
          return start
        }
        from = found.end
      }
      if (!found) {
        return start
      }
      const config = TextDocument.create(configUri.toString(), 'json', 0, text)
      return { start: config.positionAt(found.start), end: config.positionAt(found.end) }
    } catch (error) {
      if (isOperationCancelled(error)) {
        throw error
      }
      return start
    }
  }

  /**
   * Finds the ref under the cursor, if the cursor is inside a Markdown string
   */
  protected findMarkdownRef(document: LangiumDocument, params: DefinitionParams): DocumentMarkdownRef | undefined {
    const root = document.parseResult.value.$cstNode
    if (!root) {
      return undefined
    }
    const offset = document.textDocument.offsetAt(params.position)
    const leaf = CstUtils.findLeafNodeAtOffset(root, offset)
    if (!leaf || leaf.tokenType.name !== 'MarkdownString' || !ast.isMarkdownOrString(leaf.astNode)) {
      return undefined
    }
    return markdownRefsOf(leaf.astNode, document).find(r => r.offset.start <= offset && offset <= r.offset.end)
  }

  protected markdownRefLinks(document: LangiumDocument, { ref, targetRange }: DocumentMarkdownRef): LocationLink[] {
    const projectId = projectIdFrom(document)
    let targets: AstNodeDescription[]
    switch (ref.kind) {
      case 'element': {
        targets = this.services.shared.workspace.ProjectsManager
          .projectOfId(projectId)
          .elements.byFqn(Fqn(ref.target))
          .toArray()
        break
      }
      case 'view': {
        targets = this.services.shared.workspace.IndexManager
          .projectElements(projectId, ast.LikeC4View.$type)
          .filter(desc => desc.name === ref.target)
          .toArray()
        break
      }
      case 'unknown': {
        targets = []
        break
      }
    }
    return targets.flatMap(desc => {
      const selectionRange = desc.nameSegment?.range
      if (!selectionRange) {
        return []
      }
      // Full range of the target node, as the default provider does
      const targetDocument = this.langiumDocuments.getDocument(desc.documentUri)
      const node = desc.node
        ?? (targetDocument ? this.astNodeLocator.getAstNode(targetDocument.parseResult.value, desc.path) : undefined)
      const range = node?.$cstNode?.range ?? selectionRange
      return LocationLink.create(desc.documentUri.toString(), range, selectionRange, targetRange)
    })
  }
}

/**
 * Finds `key:` in the text of a JSON config after the given offset: the key may be in double or single quotes,
 * or without them.
 */
function findKey(text: string, key: string, from: number): { start: number; end: number } | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`(["']?)${escaped}\\1\\s*:`, 'g')
  pattern.lastIndex = from
  const match = pattern.exec(text)
  if (!match) {
    return undefined
  }
  const quote = match[1]?.length ?? 0
  const start = match.index + quote
  return { start, end: start + key.length }
}
