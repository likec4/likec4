import type { ProjectId } from '@likec4/core'
import type { CancellationToken } from 'vscode-languageserver'
import type { LikeC4SharedServices } from '../module'
import type { LangiumDocuments } from './LangiumDocuments'
import {
  type AstNodeDescription,
  type LangiumDocument,
  type Stream,
  AstUtils,
  DefaultIndexManager,
  EMPTY_STREAM,
  isReference,
  stream,
} from 'langium'
import { ast } from '../ast'

export class IndexManager extends DefaultIndexManager {

  protected override readonly documents: LangiumDocuments

  constructor(protected services: LikeC4SharedServices) {
    super(services)
    this.documents = services.workspace.LangiumDocuments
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
   * Kept cheap: a substring check on the text, no parsing.
   */
  override isAffected(document: LangiumDocument, changedUris: Set<string>): boolean {
    if (super.isAffected(document, changedUris)) {
      return true
    }
    if (changedUris.size === 0) {
      return false
    }
    const needsProjectCheck = document.textDocument.getText().includes('[[') ||
      document.references.some(
        ref => isReference(ref) && ref.ref && ast.isTagRef(ref.ref) && AstUtils.getDocument(ref.ref) === document,
      )
    if (!needsProjectCheck) {
      return false
    }
    const projects = this.services.workspace.ProjectsManager
    const projectId = document.likec4ProjectId ?? projects.ownerProjectId(document)
    for (const uri of changedUris) {
      if (projects.isIncluded(projectId, uri)) {
        return true
      }
    }
    return false
  }

  projectElements(projectId: ProjectId, nodeType?: string, uris?: Set<string>): Stream<AstNodeDescription> {
    if ((uris && uris.size === 0) || this.symbolIndex.size === 0) {
      return EMPTY_STREAM
    }
    // Get all documents in the project
    // (sorted by URI for consistent results)
    return stream(this.documents.projectDocuments(projectId))
      .flatMap((doc: LangiumDocument) => {
        const uri = doc.uri.toString()
        if (uris && !uris.has(uri)) {
          return []
        }
        if (!this.symbolIndex.has(uri)) {
          return []
        }
        return this.getFileDescriptions(uri, nodeType)
      })
  }
}
