import { createRuntimeStarter, installMarkdownBootstrap, showStartupError } from './bootstrap.ts'
import { documentKey, positionSnapshots, previewDiagnostics, startFrameTrace } from './viewport.ts'

const diag = previewDiagnostics()
diag.marks['scriptStart'] ??= Math.round(performance.now())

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
    showStartupError(document, 'Failed to load interactive LikeC4 preview.')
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
  let initialTimer: ReturnType<typeof setTimeout> | undefined
  const onLoad = () => {
    if (initialTimer !== undefined) {
      clearTimeout(initialTimer)
      initialTimer = undefined
    }
    setTimeout(startApp, 0)
  }
  window.addEventListener('load', onLoad, { once: true })
  initialTimer = setTimeout(() => {
    initialTimer = undefined
    window.removeEventListener('load', onLoad)
    startApp()
  }, 250)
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
