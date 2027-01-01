import type { AstNode, Cancellation, LangiumDocument, Mutable, ParseResult, TextDocument, URI } from 'langium'
import type { LikeC4SharedServices } from '../module'
import type { ProjectsManager } from './ProjectsManager'
import { DefaultLangiumDocumentFactory, DocumentState } from 'langium'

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

  /**
   * The text of a project manifest is kept by the projects, no file system has it
   */
  protected override async getInitialText(
    uri: URI,
    cancellationToken: Cancellation.CancellationToken,
  ): Promise<string> {
    return this.projects.manifestText(uri) ?? await super.getInitialText(uri, cancellationToken)
  }

  override async update<T extends AstNode = AstNode>(
    document: Mutable<LangiumDocument<T>>,
    cancellationToken: Cancellation.CancellationToken,
  ): Promise<LangiumDocument<T>> {
    const text = this.projects.manifestText(document.uri)
    if (text === undefined) {
      return await super.update(document, cancellationToken)
    }
    // Same as the base class does, with the text taken from the projects
    if (document.parseResult.value.$cstNode?.root.fullText !== text) {
      Object.defineProperty(document, 'textDocument', {
        get: this.createTextDocumentGetter(document.uri, text),
        configurable: true,
      })
      document.parseResult = await this.parseAsync(document.uri, text, cancellationToken)
      ;(document.parseResult.value as Mutable<AstNode>).$document = document
    }
    document.state = DocumentState.Parsed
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
