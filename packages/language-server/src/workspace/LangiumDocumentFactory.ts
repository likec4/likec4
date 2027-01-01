import type { AstNode, LangiumDocument, ParseResult, TextDocument, URI } from 'langium'
import type { LikeC4SharedServices } from '../module'
import type { ProjectsManager } from './ProjectsManager'
import { DefaultLangiumDocumentFactory } from 'langium'

/**
 * Creates documents that know their project.
 *
 * `likec4ProjectId` of a document is the id of the project that owns it, asked from
 * {@link ProjectsManager.ownerOf} on every read. It is defined here and nowhere else,
 * so it follows the projects as they change and is never assigned.
 */
export class LikeC4DocumentFactory extends DefaultLangiumDocumentFactory {
  constructor(protected services: LikeC4SharedServices) {
    super(services)
  }

  protected override createLangiumDocument<T extends AstNode = AstNode>(
    parseResult: ParseResult<T>,
    uri: URI,
    textDocument?: TextDocument,
    text?: string,
  ): LangiumDocument<T> {
    const document = super.createLangiumDocument(parseResult, uri, textDocument, text)
    Object.defineProperty(document, 'likec4ProjectId', {
      get: () => this.projects.ownerOf(document).id,
      enumerable: true,
    })
    return document
  }

  #projects: ProjectsManager | undefined
  /**
   * Kept here: the getter is read for every reference in a document,
   * and a service is looked up by name on each access
   */
  protected get projects(): ProjectsManager {
    return this.#projects ??= this.services.workspace.ProjectsManager
  }
}
