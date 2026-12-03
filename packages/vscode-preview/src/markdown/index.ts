import { createRuntimeStarter, installMarkdownBootstrap } from './bootstrap.ts'
import { documentKey, positionSnapshots, previewDiagnostics, startFrameTrace } from './viewport.ts'

const diag = previewDiagnostics()
diag.marks['scriptStart'] ??= Math.round(performance.now())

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

const starter = createRuntimeStarter({
  doc: document,
  win: window,
  async loadAndStart() {
    const app = await import('./app.tsx')
    app.start()
  },
  onStarted() {
    diag.started = true
  },
  onError(err) {
    console.error('Failed to start LikeC4 markdown preview runtime', err)
  },
  onExhausted() {
    showStartupError('Failed to load interactive LikeC4 preview.')
  },
})

function startApp(): void {
  starter.start()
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
