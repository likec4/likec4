import { installMarkdownBootstrap } from './bootstrap.ts'
import { documentKey, positionSnapshots, previewDiagnostics, startFrameTrace } from './viewport.ts'

const diag = previewDiagnostics()
diag.marks['scriptStart'] ??= Math.round(performance.now())

const RETRY_DELAYS_MS = [500, 1500] as const

let starting = false
let retryAttempt = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined

function showStartupError(message: string): void {
  for (const host of document.querySelectorAll('.likec4-view:not([data-likec4-ready])')) {
    if (host.querySelector(':scope > .likec4-notice')) {
      continue
    }
    const notice = document.createElement('div')
    notice.className = 'likec4-notice likec4-notice-error'
    notice.setAttribute('role', 'alert')
    notice.textContent = message
    host.prepend(notice)
  }
}

function startApp(): void {
  if (diag.started || starting) {
    return
  }
  starting = true
  if (retryTimer !== undefined) {
    clearTimeout(retryTimer)
    retryTimer = undefined
  }
  void import('./app.tsx')
    .then((app) => {
      app.start()
      diag.started = true
      retryAttempt = 0
    })
    .catch((err) => {
      starting = false
      console.error('Failed to start LikeC4 markdown preview runtime', err)
      if (!document.querySelector('.likec4-view')) {
        return
      }
      const delay = RETRY_DELAYS_MS[retryAttempt]
      if (delay !== undefined) {
        retryAttempt++
        retryTimer = setTimeout(startApp, delay)
        return
      }
      showStartupError('Failed to load interactive LikeC4 preview.')
      window.addEventListener(
        'vscode.markdown.updateContent',
        () => {
          retryAttempt = 0
          startApp()
        },
        { once: true },
      )
    })
}

function activatePreview(): void {
  positionSnapshots(documentKey())
  diag.marks['snapshotsPositioned'] ??= Math.round(performance.now())
  startFrameTrace()

  if (document.readyState === 'complete') {
    setTimeout(startApp, 0)
    return
  }
  window.addEventListener('load', () => {
    setTimeout(startApp, 0)
  }, { once: true })
  setTimeout(startApp, 250)
}

function onReady(): void {
  installMarkdownBootstrap({
    doc: document,
    win: window,
    hasStarted: () => Boolean(diag.started),
    activate: activatePreview,
  })
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', onReady, { once: true })
} else {
  onReady()
}
