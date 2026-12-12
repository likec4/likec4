import type { ProjectId } from '@likec4/core'
import type { CancellationToken } from 'vscode-languageserver'
import type { LikeC4SharedServices } from '../module'
import {
  type AstNodeDescription,
  type LangiumDocument,
  type Stream,
  DefaultIndexManager,
  stream,
} from 'langium'

export class IndexManager extends DefaultIndexManager {
  constructor(protected services: LikeC4SharedServices) {
    super(services)
  }

  override async updateContent(document: LangiumDocument, cancelToken?: CancellationToken): Promise<void> {
    const projects = this.services.workspace.ProjectsManager
    // Ensure the document is assigned to a project
    document.likec4ProjectId = projects.ownerProjectId(document)
    await super.updateContent(document, cancelToken)
  }

  /**
   * In addition to Langium references, a document is affected when it may have element/view refs
   * in Markdown (`[[cloud.api]]`, `[[view:index]]`) and any changed document is in the same project.
   * Such refs are not Langium references, so without this their warnings would go stale
   * when the referenced element or view is added, renamed or removed in another document.
   * A document is likewise affected when a changed document of the same project declares
   * in specification a tag that this document uses inline.
   * Kept cheap: substring checks on the text, no parsing.
   */
  override isAffected(document: LangiumDocument, changedUris: Set<string>): boolean {
    if (super.isAffected(document, changedUris)) {
      return true
    }
    if (changedUris.size === 0) {
      return false
    }
    const projects = this.services.workspace.ProjectsManager
    const projectId = document.likec4ProjectId ?? projects.ownerProjectId(document)
    const text = document.textDocument.getText()
    if (text.includes('[[')) {
      for (const uri of changedUris) {
        if (projects.isIncluded(projectId, uri)) {
          return true
        }
      }
    }
    // A tag used without a specification declaration resolves to its first inline use,
    // which is a local reference, so the check above does not notice when a specification
    // tag with the same name appears in another document of the project (the specification
    // declaration must win). The changed documents are not re-indexed yet at this point,
    // so look for `tag <name>` definitions in their (already updated) texts.
    if (!text.includes('#')) {
      return false
    }
    const { TextDocuments } = this.services.workspace
    for (const uri of changedUris) {
      if (!projects.isIncluded(projectId, uri)) {
        continue
      }
      // Only TextDocuments carries fresh text here: for a closed file changed on disk,
      // the cached Langium document still holds the previous text (it is refreshed in
      // the parse phase, after affected documents are selected), so falling back to it
      // could miss a newly declared tag. Invalidate conservatively instead.
      const changedText = TextDocuments?.get(uri)?.getText()
      if (changedText === undefined) {
        return true
      }
      // Any grammar-supported position and whitespace (including tabs and compact
      // `specification { tag shared }`): no line-start anchor. Comments are hidden
      // terminals in the grammar, so they may appear between `tag` and its name
      // (e.g. `tag /* note */ shared`, `tag // note\nshared`, with no surrounding
      // whitespace). Mirror those terminals here.
      // False positives (e.g. `where tag is ...`) only cause a harmless relink.
      if (/\btag(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n\r]*)*\/\*(?![\s\S]*?\*\/)/.test(changedText)) {
        // `tag` followed by an unterminated block comment: the scan cannot exclude
        // a declaration, so invalidate conservatively.
        return true
      }
      for (const match of changedText.matchAll(/\btag(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n\r]*)+([-\w]+)/g)) {
        const defined = match[1]
        if (defined && text.includes(`#${defined}`)) {
          return true
        }
      }
    }
    return false
  }

  projectElements(projectId: ProjectId, nodeType?: string, uris?: Set<string>): Stream<AstNodeDescription> {
    const projects = this.services.workspace.ProjectsManager
    let documentUris = stream(this.symbolIndex.keys())
    return documentUris
      .filter(uri => {
        if (uris && !uris.has(uri)) {
          return false
        }
        return projects.isIncluded(projectId, uri)
      })
      .flatMap(uri => this.getFileDescriptions(uri, nodeType))
  }
}
