import type { TextDocumentFilter } from 'vscode-languageclient'
import { deepEqual } from 'fast-equals'
import { computed, defineService, useWorkspaceFolders } from 'reactive-vscode'
import * as vscode from 'vscode'
import { globPattern, languageId, markdownLanguageId, markdownViewGlobPattern } from '../const.ts'
import { useExtensionLogger } from '../useExtensionLogger.ts'

/**
 * Document filters for LikeC4 sources with the given scheme:
 * - `likec4` documents (`*.c4`, `*.likec4`, `*.like-c4`)
 * - Markdown dynamic views (`*.c4.md`), which keep the `markdown` language id
 */
function likec4Filters(scheme: string, folder?: vscode.WorkspaceFolder): TextDocumentFilter[] {
  const pattern = (glob: string): string => folder ? new vscode.RelativePattern(folder, glob).pattern : glob
  return [
    { language: languageId, scheme, pattern: pattern(globPattern) },
    { language: markdownLanguageId, scheme, pattern: pattern(markdownViewGlobPattern) },
  ]
}

const useDocumentSelector = defineService(() => {
  const { logger } = useExtensionLogger()
  const wFolders = useWorkspaceFolders()

  return computed((old?: TextDocumentFilter[]): TextDocumentFilter[] => {
    try {
      const workspaceFolders = wFolders.value ?? []

      const isVirtual = workspaceFolders.every(f => f.uri.scheme !== 'file') || false

      if (workspaceFolders.length === 0) {
        logger.warn(`No workspace folder found`)
      }

      // The glob patterns used to find likec4 source files inside the workspace
      const scheme = isVirtual ? 'vscode-vfs' : 'file'
      const documentSelector = workspaceFolders.flatMap(w => likec4Filters(scheme, w))

      if (documentSelector.length === 0) {
        documentSelector.push(...likec4Filters('vscode-vfs'))
      }

      documentSelector.push(...likec4Filters('vscode-remote'))

      return old && deepEqual(old, documentSelector) ? old : documentSelector
    } catch (error) {
      logger.error(`Failed to compute document selector`, { error })
      return old ?? [
        ...likec4Filters('file'),
        ...likec4Filters('vscode-remote'),
      ]
    }
  })
})

export default useDocumentSelector
