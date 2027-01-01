import type { AstNodeDescription } from 'langium'
import type { WorkspaceSymbol } from 'vscode-languageserver'
import { DefaultWorkspaceSymbolProvider } from 'langium/lsp'
import { isProjectManifest } from '../likec4lib'

export class WorkspaceSymbolProvider extends DefaultWorkspaceSymbolProvider {
  /**
   * What a project manifest declares is not a symbol to go to: the document is kept in memory for linking
   */
  protected override getWorkspaceSymbol(astDescription: AstNodeDescription): WorkspaceSymbol | undefined {
    if (isProjectManifest(astDescription.documentUri)) {
      return undefined
    }
    return super.getWorkspaceSymbol(astDescription)
  }
}
