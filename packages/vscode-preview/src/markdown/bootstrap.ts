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
 * Renders a visible startup-failure notice onto unready hosts without hiding model diagnostics.
 * Replaces transient "loading" notices, skips hosts already showing a model/view error,
 * and prepends alongside stale warnings or static SVGs.
 */
export function showStartupError(
  doc: Pick<Document, 'querySelectorAll' | 'createElement'>,
  message: string,
): void {
  for (const host of doc.querySelectorAll('.likec4-view:not([data-likec4-ready])')) {
    if (host.querySelector(':scope > [data-likec4-startup-error]')) {
      continue
    }
    let state: string | undefined
    const script = host.querySelector(':scope > script[type="application/json"]')
    if (script?.textContent) {
      try {
        const parsed = JSON.parse(script.textContent) as { state?: unknown }
        if (typeof parsed.state === 'string') {
          state = parsed.state
        }
      } catch {
        state = undefined
      }
    }
    if (state === 'error') {
      continue
    }
    if (state === 'loading') {
      for (const existing of host.querySelectorAll(':scope > .likec4-notice')) {
        existing.remove()
      }
    }
    const notice = doc.createElement('div')
    notice.className = 'likec4-notice likec4-notice-error'
    notice.setAttribute('role', 'alert')
    notice.setAttribute('data-likec4-startup-error', 'true')
    notice.textContent = message
    host.prepend(notice)
  }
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
 * content-update recovery so removing `.likec4-view` hosts before or during a failed
 * start still recovers cleanly when hosts reappear, without letting continuous edits
 * while hosts stay present bypass retry backoff.
 */
export function createRuntimeStarter(deps: RuntimeStarterDeps): RuntimeStarter {
  const retryDelays = deps.retryDelaysMs ?? [500, 1500]
  const schedule = deps.schedule ?? ((cb, ms) => setTimeout(cb, ms))
  const cancelSchedule = deps.cancelSchedule ?? ((id) => clearTimeout(id))

  let started = false
  let starting = false
  let disposed = false
  let hostsWereAbsent = false
  let hostsCycledWhileStarting = false
  let exhausted = false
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
    if (starting) {
      if (!hasLikeC4Host(deps.doc)) {
        hostsWereAbsent = true
        hostsCycledWhileStarting = false
        exhausted = false
        return
      }
      if (hostsWereAbsent) {
        hostsWereAbsent = false
        exhausted = false
        hostsCycledWhileStarting = true
      }
      return
    }
    if (!hasLikeC4Host(deps.doc)) {
      hostsWereAbsent = true
      hostsCycledWhileStarting = false
      exhausted = false
      clearRetry()
      return
    }
    if (!hostsWereAbsent) {
      if (exhausted) {
        deps.onExhausted?.()
      }
      return
    }
    hostsWereAbsent = false
    hostsCycledWhileStarting = false
    exhausted = false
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
    if (disposed || started || starting || exhausted || retryTimer !== undefined) {
      return
    }
    if (!hasLikeC4Host(deps.doc)) {
      hostsWereAbsent = true
      exhausted = false
      clearRetry()
      armRecovery()
      return
    }
    hostsWereAbsent = false
    hostsCycledWhileStarting = false
    starting = true
    clearRetry()
    armRecovery()
    void (() => {
      try {
        return deps.loadAndStart()
      } catch (err) {
        return Promise.reject(err)
      }
    })().then(
      () => {
        starting = false
        if (disposed) {
          return
        }
        started = true
        hostsWereAbsent = false
        hostsCycledWhileStarting = false
        exhausted = false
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
          hostsWereAbsent = true
          hostsCycledWhileStarting = false
          exhausted = false
          return
        }
        if (hostsCycledWhileStarting) {
          hostsCycledWhileStarting = false
          hostsWereAbsent = false
          exhausted = false
          retryAttempt = 0
          start()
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
        if (!exhausted) {
          exhausted = true
          deps.onExhausted?.()
        }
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
