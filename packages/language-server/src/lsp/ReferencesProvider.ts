import type { LangiumDocument, LeafCstNode } from 'langium'
import type { Location, ReferenceParams } from 'vscode-languageserver'
import { DefaultReferencesProvider } from 'langium/lsp'
import { URI } from 'vscode-uri'
import { isProjectManifest } from '../likec4lib'

/**
 * The project name of an import is declared in a project manifest, a document the language server
 * keeps in memory (see `projectManifestUri`). It is not for reading: the references to a project
 * are the imports from it, the declaration is left out.
 */
export class LikeC4ReferencesProvider extends DefaultReferencesProvider {
  protected override getReferences(
    selectedNode: LeafCstNode,
    params: ReferenceParams,
    document: LangiumDocument,
  ): Location[] {
    return super.getReferences(selectedNode, params, document)
      .filter(location => !isProjectManifest(URI.parse(location.uri)))
  }
}
