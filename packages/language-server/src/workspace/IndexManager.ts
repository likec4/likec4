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
      if (this.declaresTagUsedIn(changedText, text)) {
        return true
      }
    }
    return false
  }

  /**
   * Whether `changedText` declares a tag that `text` uses inline (`#name`).
   *
   * Any grammar-supported position and whitespace (including tabs and compact
   * `specification { tag shared }`): no line-start anchor. Comments are hidden
   * terminals in the grammar, so block and line comments may appear between
   * `tag` and its name, with no surrounding whitespace, and are also skipped
   * before the keyword so a commented `tag` cannot hide a real declaration.
   * Mirror those terminals here.
   * False positives (e.g. `where tag is ...`) only cause a harmless relink.
   *
   * Forward-only scan: each position is visited at most once across all `tag`
   * occurrences, so many adjacent comments cannot cause the exponential
   * backtracking that a combined whitespace/comment regex would.
   */
  private declaresTagUsedIn(changedText: string, text: string): boolean {
    const namePattern = /[-\w]+/y
    const whitespace = /\s/
    const wordChar = /[\w]/
    // Skip a comment starting at `pos`; returns the position after it, or -1
    // for an unterminated block comment. Caller distinguishes context.
    const skipComment = (pos: number): number => {
      if (changedText.startsWith('//', pos)) {
        let end = pos + 2
        while (end < changedText.length && changedText.charAt(end) !== '\n' && changedText.charAt(end) !== '\r') {
          end++
        }
        return end
      }
      const end = changedText.indexOf('*/', pos + 2)
      return end === -1 ? -1 : end + 2
    }
    // Skip a quoted string starting at `pos`; returns the position after it, or
    // -1 for an unterminated string. Handles multiline `'''` / `"""` and escapes.
    const skipString = (pos: number): number => {
      if (changedText.startsWith('\'\'\'', pos) || changedText.startsWith('"""', pos)) {
        const delim = changedText.slice(pos, pos + 3)
        const end = changedText.indexOf(delim, pos + 3)
        return end === -1 ? -1 : end + 3
      }
      const quote = changedText.charAt(pos)
      let end = pos + 1
      while (end < changedText.length) {
        const ch = changedText.charAt(end)
        if (ch === '\\') {
          end += 2
          continue
        }
        if (ch === quote) {
          return end + 1
        }
        end++
      }
      return -1
    }
    let pos = 0
    while (pos < changedText.length) {
      // Skip quoted strings before checking for comments, so `//` or `/*` inside
      // strings (e.g. URLs) does not hide a subsequent `tag` declaration.
      const ch = changedText.charAt(pos)
      if (ch === '"' || ch === '\'') {
        const after = skipString(pos)
        if (after === -1) {
          // Unterminated string swallows the rest while editing: invalidate conservatively.
          return true
        }
        pos = after
        continue
      }
      // Skip comments before looking for a keyword, so e.g. `// tag\n tag shared`
      // does not consume the real declaration as the name of the commented `tag`.
      if (changedText.startsWith('//', pos) || changedText.startsWith('/*', pos)) {
        const after = skipComment(pos)
        if (after === -1) {
          // Unterminated block comment swallows the rest: no declaration can be
          // seen after it, but the scan cannot exclude one while editing.
          return true
        }
        pos = after
        continue
      }
      const isTagKeyword = changedText.startsWith('tag', pos)
        && (pos === 0 || !wordChar.test(changedText.charAt(pos - 1)))
        && !wordChar.test(changedText.charAt(pos + 3))
      if (!isTagKeyword) {
        pos++
        continue
      }
      pos += 3
      let separated = false
      let scanning = true
      while (pos < changedText.length && scanning) {
        switch (true) {
          case whitespace.test(changedText.charAt(pos)):
            pos++
            separated = true
            break
          case changedText.startsWith('//', pos):
          case changedText.startsWith('/*', pos): {
            const after = skipComment(pos)
            if (after === -1) {
              // `tag` followed by an unterminated block comment: the scan cannot
              // exclude a declaration, so invalidate conservatively.
              return true
            }
            pos = after
            separated = true
            break
          }
          default:
            scanning = false
        }
      }
      if (!separated) {
        continue
      }
      namePattern.lastIndex = pos
      const nameMatch = namePattern.exec(changedText)
      if (!nameMatch) {
        continue
      }
      const defined = nameMatch[0]
      // Skip past the declaration (including any comments consumed above), so a
      // `tag` mentioned inside those comments is not scanned again.
      pos = namePattern.lastIndex
      if (text.includes(`#${defined}`)) {
        return true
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
