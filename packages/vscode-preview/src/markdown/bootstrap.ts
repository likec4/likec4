export interface BootstrapDeps {
  readonly doc: Document
  readonly win: Pick<Window, 'addEventListener' | 'removeEventListener'>
  readonly hasStarted: () => boolean
  readonly activate: () => void
}

export interface RuntimeStarterDeps {
  readonly doc: Pick<Document, 'querySelector'>
  readonly win: Pick<Window, 'addEventListener' | 'removeEventListener'>
  readonly retryDelaysMs?: ReadonlyArray<number> | undefined
  readonly loadAndStart: () => Promise<void>
  readonly onStarted: () => void
  readonly onError?: ((err: unknown) => void) | undefined
  readonly onExhausted?: (() => void) | undefined
  readonly schedule?: ((cb: () => void, ms: number) => ReturnType<typeof setTimeout>) | undefined
  readonly cancelSchedule?: ((id: ReturnType<typeof setTimeout>) => void) | undefined
}

export interface RuntimeStarter {
  start(): void
  isStarted(): boolean
  dispose(): void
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

/**
 * Coordinates runtime dynamic import/start with bounded backoff retries and persistent
 * content-update recovery so removing all `.likec4-view` hosts during a failed start
 * still recovers cleanly if a later update reintroduces a host.
 */
export function createRuntimeStarter(deps: RuntimeStarterDeps): RuntimeStarter {
  const retryDelays = deps.retryDelaysMs ?? [500, 1500]
  const schedule = deps.schedule ?? ((cb, ms) => setTimeout(cb, ms))
  const cancelSchedule = deps.cancelSchedule ?? ((id) => clearTimeout(id))

  let started = false
  let starting = false
  let disposed = false
  let retryAttempt = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let recoveryArmed = false

  const clearRetry = () => {
    if (retryTimer !== undefined) {
      cancelSchedule(retryTimer)
      retryTimer = undefined
    }
  }

  const disarmRecovery = () => {
    if (recoveryArmed) {
      recoveryArmed = false
      deps.win.removeEventListener('vscode.markdown.updateContent', onRecoveryUpdate)
    }
  }

  function onRecoveryUpdate() {
    if (disposed || started) {
      disarmRecovery()
      return
    }
    if (!hasLikeC4Host(deps.doc)) {
      return
    }
    clearRetry()
    retryAttempt = 0
    start()
  }

  const armRecovery = () => {
    if (disposed || started || recoveryArmed) {
      return
    }
    recoveryArmed = true
    deps.win.addEventListener('vscode.markdown.updateContent', onRecoveryUpdate)
  }

  function start(): void {
    if (disposed || started || starting || !hasLikeC4Host(deps.doc)) {
      return
    }
    starting = true
    clearRetry()
    void deps.loadAndStart().then(
      () => {
        starting = false
        if (disposed) {
          return
        }
        started = true
        retryAttempt = 0
        disarmRecovery()
        deps.onStarted()
      },
      (err) => {
        starting = false
        if (disposed) {
          return
        }
        deps.onError?.(err)
        armRecovery()
        if (!hasLikeC4Host(deps.doc)) {
          return
        }
        const delay = retryDelays[retryAttempt]
        if (delay !== undefined) {
          retryAttempt++
          retryTimer = schedule(() => {
            retryTimer = undefined
            start()
          }, delay)
          return
        }
        deps.onExhausted?.()
      },
    )
  }

  return {
    start,
    isStarted: () => started,
    dispose() {
      disposed = true
      clearRetry()
      disarmRecovery()
    },
  }
}
