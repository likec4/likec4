/**
 * Intercepts clicks on links to local workspace files and routes them through
 * a callback instead of allowing default navigation.
 *
 * In VSCode webviews, a relative link resolves against the webview URL, so the
 * default navigation cannot open the file in the editor. Anchors that the
 * language server can resolve carry the raw link as `data-likec4-local-link`,
 * its declaring document path as `data-likec4-local-source` and the declaring
 * project as `data-likec4-local-project`; the extension host resolves the
 * target through the language server and opens it.
 *
 * Mirrors interceptExternalLinks: left-click uses capture phase so it fires
 * before React's event system can stop propagation, and interactive elements
 * inside the anchor (the copy button) handle their own clicks.
 */

const interactiveSelector = 'button, [role="button"], input, select, textarea'
const localLinkSelector = 'a[data-likec4-local-link]'

export function handleLocalLinkClick(
  e: MouseEvent,
  openLocalLink: (url: string, sourcePath: string, projectId?: string) => void,
): void {
  const target = e.target
  if (!target || typeof (target as Element).closest !== 'function') return

  const el = target as Element

  if (el.closest(interactiveSelector)) {
    if (el.closest(localLinkSelector)) {
      e.preventDefault()
    }
    return
  }

  const anchor = el.closest(localLinkSelector)
  if (!anchor) return
  const url = anchor.getAttribute('data-likec4-local-link')
  const sourcePath = anchor.getAttribute('data-likec4-local-source')
  const projectId = anchor.getAttribute('data-likec4-local-project') || undefined
  if (!url || !sourcePath) return
  e.preventDefault()
  e.stopPropagation()
  openLocalLink(url, sourcePath, projectId)
}

export function interceptLocalLinks(
  openLocalLink: (url: string, sourcePath: string, projectId?: string) => void,
  target: Pick<Document, 'addEventListener' | 'removeEventListener'> = document,
): () => void {
  const handler = (e: Event) => handleLocalLinkClick(e as MouseEvent, openLocalLink)
  const auxHandler = (e: Event) => {
    if ((e as MouseEvent).button === 1) {
      handler(e)
    }
  }

  target.addEventListener('click', handler, true)
  target.addEventListener('auxclick', auxHandler)

  return () => {
    target.removeEventListener('click', handler, true)
    target.removeEventListener('auxclick', auxHandler)
  }
}
