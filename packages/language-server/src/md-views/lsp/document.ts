import type { ProjectId } from '@likec4/core'
import type { Range } from 'vscode-languageserver-types'
import type { MarkdownRefOccurrence, MarkdownViewDocument, TextRange } from '../../markdown-views'
import type { LikeC4Services } from '../../module'
import { URI } from 'langium'
import { TextDocument } from 'vscode-languageserver-textdocument'
import { parseMarkdownView } from '../../markdown-views'

/**
 * Markdown view document (`*.c4.md`) as seen by the LSP providers
 */
export interface MarkdownViewLspDocument {
  readonly uri: URI
  readonly text: string
  readonly textDocument: TextDocument
  readonly parsed: MarkdownViewDocument
  readonly projectId: ProjectId
}

/**
 * Returns the document with the current text: the open editor wins over the kept document
 * (they are the same, unless the change has not reached the kept document yet).
 */
export function getMarkdownViewDocument(services: LikeC4Services, uriString: string): MarkdownViewLspDocument | null {
  const uri = URI.parse(uriString)
  const markdownViews = services.likec4.MarkdownViews
  const source = markdownViews.get(uri)
  const opened = services.shared.workspace.TextDocuments?.get(uri.toString())
  const text = opened?.getText() ?? source?.text
  if (text === undefined) {
    return null
  }
  const isSame = source?.text === text
  return {
    uri,
    text,
    textDocument: isSame ? source.textDocument : TextDocument.create(uri.toString(), 'markdown', 0, text),
    parsed: isSame ? source.parsed : parseMarkdownView(text, uri.toString()),
    projectId: services.shared.workspace.ProjectsManager.ownerProjectId(uri),
  }
}

export function toRange(textDocument: TextDocument, range: TextRange): Range {
  return {
    start: textDocument.positionAt(range.start),
    end: textDocument.positionAt(range.end),
  }
}

/**
 * Ref (`[[fqn]]`, `[[view:id]]`, `navigateTo: id`) under the offset (the end of the ref is inclusive)
 */
export function findRefAt(doc: MarkdownViewDocument, offset: number): MarkdownRefOccurrence | undefined {
  return doc.refs.find(ref => offset >= ref.fullRange.start && offset <= ref.fullRange.end)
}
