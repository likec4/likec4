import type { Fqn, ProjectId, ViewId } from '@likec4/core'
import type { CancellationToken, DefinitionParams } from 'vscode-languageserver-protocol'
import type { Location } from 'vscode-languageserver-types'
import type { LikeC4Services } from '../../module'
import { LocationLink } from 'vscode-languageserver-types'
import { findRefAt, getMarkdownViewDocument, toRange } from './document'

/**
 * Go to definition in Markdown views (`*.c4.md`, experiment):
 * `[[fqn]]` → the element, `[[view:id]]` and `navigateTo: id` → the view
 * (the DSL view, or the id of the Markdown view).
 */
export class MarkdownViewDefinitionProvider {
  constructor(protected services: LikeC4Services) {}

  getDefinition(params: DefinitionParams, _cancelToken?: CancellationToken): LocationLink[] | null {
    const doc = getMarkdownViewDocument(this.services, params.textDocument.uri)
    if (!doc) {
      return null
    }
    const ref = findRefAt(doc.parsed, doc.textDocument.offsetAt(params.position))
    if (!ref) {
      return null
    }
    const location = ref.kind === 'element'
      ? this.services.likec4.ModelLocator.locateElement(ref.target as Fqn, doc.projectId)
      : this.locateView(ref.target, doc.projectId)
    if (!location) {
      return null
    }
    return [
      LocationLink.create(location.uri, location.range, location.range, toRange(doc.textDocument, ref.range)),
    ]
  }

  /**
   * Markdown views first (they are not in the Langium index), then DSL views
   */
  locateView(viewId: string, projectId: ProjectId): Location | null {
    const markdownView = this.services.likec4.MarkdownViews.documents(projectId)
      .find(source => source.parsed.view?.id === viewId)
    if (markdownView) {
      return {
        uri: markdownView.uri.toString(),
        range: toRange(markdownView.textDocument, markdownView.parsed.idRange),
      }
    }
    return this.services.likec4.ModelLocator.locateView(viewId as ViewId, projectId)
  }
}
