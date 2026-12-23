import type { ProjectId } from '@likec4/core'
import type { LangiumDocument } from 'langium'
import type { DocumentLinkProvider } from 'langium/lsp'
import type { LikeC4Services } from '../module'
import { isAnyOf } from '@likec4/core/utils'
import { AstUtils, GrammarUtils, interruptAndCheck } from 'langium'
import { UriUtils } from 'langium'
import {
  hasLeadingSlash,
  hasProtocol,
  isRelative,
  joinRelativeURL,
  withoutBase,
  withoutLeadingSlash,
} from 'ufo'
import { type DocumentLink, type DocumentLinkParams, CancellationToken } from 'vscode-languageserver'
import { ast, isLikeC4UserDocument, resolveDescriptionFile } from '../ast'
import { logWarnError } from '../logger'

export class LikeC4DocumentLinkProvider implements DocumentLinkProvider {
  constructor(private services: LikeC4Services) {
    //
  }

  async getDocumentLinks(
    doc: LangiumDocument,
    _params: DocumentLinkParams,
    cancelToken: CancellationToken = CancellationToken.None,
  ): Promise<DocumentLink[]> {
    if (!isLikeC4UserDocument(doc) || this.services.shared.workspace.ProjectsManager.isExcluded(doc)) {
      return Promise.resolve([])
    }
    const links: DocumentLink[] = []
    for (
      const n of AstUtils.streamAllContents(doc.parseResult.value).filter(
        isAnyOf(ast.isLinkProperty, ast.isDescriptionFileProperty),
      )
    ) {
      try {
        const range = GrammarUtils.findNodeForProperty(n.$cstNode, 'value')?.range
        if (!range) {
          continue
        }
        const target = ast.isDescriptionFileProperty(n)
          ? resolveDescriptionFile(n, doc)?.toString()
          : this.resolveLink(doc, n.value)
        if (target && hasProtocol(target)) {
          links.push({
            range,
            target,
          })
        }
      } catch (e) {
        logWarnError(e)
      }
    }
    await interruptAndCheck(cancelToken)
    return links
  }

  resolveLink(doc: LangiumDocument, link: string): string {
    if (hasProtocol(link) || hasLeadingSlash(link)) {
      return link
    }
    if (isRelative(link)) {
      return joinRelativeURL(UriUtils.dirname(doc.uri).toString(), link)
    }
    const base = this.services.shared.workspace.ProjectsManager.getProject(doc).folderUri.toString()
    return joinRelativeURL(base, link)
  }

  /**
   * Resolves a link declared in a document identified by its declaring project id
   * and project-relative path (`Link.sourceProjectId` and `Link.sourcePath`).
   * When `projectId` is given, only a document in that project matches; otherwise
   * the first document at `sourcePath` is used. Returns null when no such document is loaded.
   */
  resolveLinkBySourcePath(projectId: ProjectId | undefined, sourcePath: string, link: string): string | null {
    const projectsManager = this.services.shared.workspace.ProjectsManager
    const sourcePathOf = (doc: LangiumDocument) => UriUtils.relative(projectsManager.getProject(doc).folderUri, doc.uri)
    const matches = this.services.shared.workspace.LangiumDocuments.userDocuments
      .filter(doc => sourcePathOf(doc) === sourcePath)
      .toArray()
    const doc = projectId
      ? matches.find(doc => projectsManager.getProject(doc).id === projectId)
      : matches[0]
    return doc ? this.resolveLink(doc, link) : null
  }

  relativeLink(doc: LangiumDocument, link: string): string | null {
    if (hasLeadingSlash(link)) {
      return withoutLeadingSlash(link)
    }
    if (isRelative(link)) {
      const base = this.services.shared.workspace.ProjectsManager.getProject(doc).folderUri.toString()
      const docURL = new URL(doc.uri.toString())
      const linkURL = new URL(link, docURL).toString()
      return withoutLeadingSlash(
        withoutBase(linkURL, base),
      )
    }
    return null
  }
}
