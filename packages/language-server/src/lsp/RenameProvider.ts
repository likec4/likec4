import type { LangiumDocument, MaybePromise } from 'langium'
import type { CancellationToken, RenameParams } from 'vscode-languageserver'
import type { WorkspaceEdit } from 'vscode-languageserver-types'
import type { LikeC4Services } from '../module'
import { DefaultRenameProvider } from 'langium/lsp'

export class LikeC4RenameProvider extends DefaultRenameProvider {
  constructor(services: LikeC4Services) {
    super(services)
  }

  /**
   * A tag declared inline is both a declaration and a reference to itself, so the
   * default provider would emit two edits for the same range. Drop duplicate edits.
   */
  override async rename(
    document: LangiumDocument,
    params: RenameParams,
    cancelToken?: CancellationToken,
  ): Promise<WorkspaceEdit | undefined> {
    const edit: MaybePromise<WorkspaceEdit | undefined> = super.rename(document, params, cancelToken)
    const resolved = await edit
    if (!resolved?.changes) {
      return resolved
    }
    for (const uri of Object.keys(resolved.changes)) {
      const edits = resolved.changes[uri]
      if (!edits) {
        continue
      }
      const seen = new Set<string>()
      resolved.changes[uri] = edits.filter(textEdit => {
        const { start, end } = textEdit.range
        const key = `${start.line}:${start.character}-${end.line}:${end.character}`
        if (seen.has(key)) {
          return false
        }
        seen.add(key)
        return true
      })
    }
    return resolved
  }
}
