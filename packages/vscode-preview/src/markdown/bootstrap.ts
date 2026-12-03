export interface BootstrapDeps {
  readonly doc: Document
  readonly win: Pick<Window, 'addEventListener' | 'removeEventListener'>
  readonly hasStarted: () => boolean
  readonly activate: () => void
}

export function hasLikeC4Host(doc: Pick<Document, 'querySelector'>): boolean {
  return doc.querySelector('.likec4-view') !== null
}

/**
 * Delays activating the markdown preview runtime until at least one `.likec4-view`
 * host exists in the document so unrelated Markdown previews do zero work.
 */
export function installMarkdownBootstrap({ doc, win, hasStarted, activate }: BootstrapDeps): void {
  let activated = false
  const tryActivate = (): boolean => {
    if (activated || hasStarted() || !hasLikeC4Host(doc)) {
      return false
    }
    activated = true
    activate()
    return true
  }

  if (tryActivate()) {
    return
  }

  const onUpdate = () => {
    if (tryActivate()) {
      win.removeEventListener('vscode.markdown.updateContent', onUpdate)
    }
  }
  win.addEventListener('vscode.markdown.updateContent', onUpdate)
}
