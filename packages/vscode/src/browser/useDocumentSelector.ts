import type { TextDocumentFilter } from 'vscode-languageclient'
import { computed, defineService, shallowRef } from 'reactive-vscode'
import { languageId, markdownLanguageId, markdownViewGlobPattern } from '../const'

const schemes = ['file', 'vscode-vfs', 'vscode-test-web', 'vscode-remote'] as const

const useDocumentSelector = defineService(() => {
  const selector = shallowRef<TextDocumentFilter[]>([
    ...schemes.map((scheme): TextDocumentFilter => ({ language: languageId, scheme })),
    // Markdown dynamic views (`*.c4.md`) keep the `markdown` language id
    ...schemes.map((scheme): TextDocumentFilter => ({
      language: markdownLanguageId,
      scheme,
      pattern: markdownViewGlobPattern,
    })),
  ])
  return computed(() => selector.value)
})

export default useDocumentSelector
