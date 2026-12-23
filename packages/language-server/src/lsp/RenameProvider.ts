import type { LangiumDocument } from 'langium'
import type { CancellationToken, RenameParams, WorkspaceEdit } from 'vscode-languageserver'
import type { LikeC4Services } from '../module'
import { AstUtils, CstUtils } from 'langium'
import { DefaultRenameProvider } from 'langium/lsp'
import { TextEdit } from 'vscode-languageserver'
import { ast } from '../ast'

export class LikeC4RenameProvider extends DefaultRenameProvider {
  constructor(services: LikeC4Services) {
    super(services)
  }

  /**
   * Tags are declared without `#` (`tag deprecated`), but referenced with it (`#deprecated`).
   * The default provider replaces both with the new name as is.
   */
  override async rename(
    document: LangiumDocument,
    params: RenameParams,
    cancelToken?: CancellationToken,
  ): Promise<WorkspaceEdit | undefined> {
    const rootNode = document.parseResult.value.$cstNode
    const offset = document.textDocument.offsetAt(params.position)
    const leafNode = rootNode && CstUtils.findDeclarationNodeAtOffset(rootNode, offset, this.grammarConfig.nameRegexp)
    const target = leafNode && this.references.findDeclarations(leafNode)[0]
    const nameNode = target && this.nameProvider.getNameNode(target)
    if (!ast.isTag(target) || !nameNode) {
      return super.rename(document, params, cancelToken)
    }
    const name = params.newName.replace(/^#/, '')
    const changes: Record<string, TextEdit[]> = {
      [AstUtils.getDocument(target).uri.toString()]: [TextEdit.replace(nameNode.range, name)],
    }
    for (const ref of this.references.findReferences(target, { includeDeclaration: false })) {
      const uri = ref.sourceUri.toString()
      changes[uri] ??= []
      changes[uri].push(TextEdit.replace(ref.segment.range, `#${name}`))
    }
    return { changes }
  }
}
