/**
 * Coalesces `markdown.preview.refresh` calls so refreshes only fire when an open
 * Markdown preview exists and references an affected project, with re-entrancy,
 * in-flight serialization, and sliding-window loop guards.
 */
export interface SkippedNoPreviewRefresh {
  readonly keys: ReadonlyArray<string>
  readonly reason: string
  readonly force: boolean
}

export interface RefreshHost {
  documentsReferencing(projectKeys: ReadonlyArray<string>): string[]
  hasOpenPreview(): boolean
  hasTrackedDocuments?(): boolean
  isDocumentOpen(docUri: string): boolean
  refresh(reason: string): void | PromiseLike<unknown>
  onSkippedNoPreview?(skipped: SkippedNoPreviewRefresh): void
  onLoopSuppressed?(reason: string): void
}

export interface RefreshSchedulerOptions {
  readonly delayMs?: number
  readonly maxRefreshesInWindow?: number
  readonly windowMs?: number
  readonly cooldownMs?: number
  readonly inFlightTimeoutMs?: number
  readonly now?: (() => number) | undefined
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return value !== null && (typeof value === 'object' || typeof value === 'function')
    && typeof (value as PromiseLike<unknown>).then === 'function'
}

export class RefreshScheduler {
  private readonly delayMs: number
  private readonly maxRefreshesInWindow: number
  private readonly windowMs: number
  private readonly cooldownMs: number
  private readonly inFlightTimeoutMs: number
  private readonly now: () => number

  private timer: ReturnType<typeof setTimeout> | undefined
  private timerForCooldown = false
  private inFlightTimer: ReturnType<typeof setTimeout> | undefined
  private readonly keys = new Set<string>()
  private reasons: string[] = []
  private forceAll = false
  private renderDepth = 0
  private refreshing = false
  private disposed = false
  private recentRefreshes: number[] = []
  private suppressedUntil = Number.NEGATIVE_INFINITY

  constructor(
    private readonly host: RefreshHost,
    delayOrOptions: number | RefreshSchedulerOptions = 50,
  ) {
    const opts = typeof delayOrOptions === 'number' ? { delayMs: delayOrOptions } : delayOrOptions
    this.delayMs = opts.delayMs ?? 50
    this.maxRefreshesInWindow = opts.maxRefreshesInWindow ?? 8
    this.windowMs = opts.windowMs ?? 2000
    this.cooldownMs = opts.cooldownMs ?? 2000
    this.inFlightTimeoutMs = opts.inFlightTimeoutMs ?? 2000
    this.now = opts.now ?? (() => performance.now())
  }

  beginRender(): void {
    this.renderDepth++
  }

  endRender(): void {
    if (this.renderDepth > 0) {
      this.renderDepth--
    }
  }

  projectsChanged(projectKeys: ReadonlyArray<string>, reason: string): void {
    if (this.disposed || this.renderDepth > 0) {
      return
    }
    for (const key of projectKeys) {
      this.keys.add(key)
    }
    this.reasons.push(reason)
    this.schedule()
  }

  refreshAll(reason: string, options?: { force?: boolean }): void {
    if (this.disposed || this.renderDepth > 0) {
      return
    }
    this.keys.add('*')
    if (options?.force) {
      this.forceAll = true
      if (this.timer && this.timerForCooldown) {
        clearTimeout(this.timer)
        this.timer = undefined
        this.timerForCooldown = false
      }
    }
    this.reasons.push(reason)
    this.schedule()
  }

  flush(): void {
    clearTimeout(this.timer)
    this.timer = undefined
    this.timerForCooldown = false
    if (this.disposed || this.refreshing) {
      return
    }
    const keys = [...this.keys]
    const reasons = this.reasons
    const force = this.forceAll
    this.keys.clear()
    this.reasons = []
    this.forceAll = false

    if (keys.length === 0) {
      return
    }
    if (keys.includes('*')) {
      if (!force && this.host.hasTrackedDocuments && !this.host.hasTrackedDocuments()) {
        return
      }
      if (!this.host.hasOpenPreview()) {
        const reasonSummary = [...new Set(reasons)].join('; ')
        this.host.onSkippedNoPreview?.({ keys, reason: reasonSummary, force })
        return
      }
    } else {
      const openReferenced = this.host.documentsReferencing(keys).filter((doc) => this.host.isDocumentOpen(doc))
      if (openReferenced.length === 0) {
        return
      }
      if (!this.host.hasOpenPreview()) {
        const reasonSummary = [...new Set(reasons)].join('; ')
        this.host.onSkippedNoPreview?.({ keys, reason: reasonSummary, force })
        return
      }
    }

    const reasonSummary = [...new Set(reasons)].join('; ')
    const now = this.now()
    this.recentRefreshes = this.recentRefreshes.filter((ts) => now - ts < this.windowMs)
    if (!force && (now < this.suppressedUntil || this.recentRefreshes.length >= this.maxRefreshesInWindow)) {
      if (now >= this.suppressedUntil) {
        this.suppressedUntil = now + this.cooldownMs
      }
      this.host.onLoopSuppressed?.(reasonSummary)
      for (const key of keys) {
        this.keys.add(key)
      }
      const existingReasons = new Set(this.reasons)
      for (const reason of reasons) {
        if (!existingReasons.has(reason)) {
          existingReasons.add(reason)
          this.reasons.push(reason)
        }
      }
      const windowOpensAt = this.recentRefreshes.length >= this.maxRefreshesInWindow
        ? this.recentRefreshes[this.recentRefreshes.length - this.maxRefreshesInWindow]! + this.windowMs
        : now
      const resumeAt = Math.max(this.suppressedUntil, windowOpensAt)
      const deferMs = Math.max(this.delayMs, resumeAt - now)
      this.schedule(deferMs, true)
      return
    }
    if (!force) {
      this.recentRefreshes.push(now)
    }

    let result: void | PromiseLike<unknown>
    try {
      result = this.host.refresh(reasonSummary)
    } catch {
      return
    }

    if (!isPromiseLike(result)) {
      return
    }

    this.refreshing = true
    let settled = false
    const finish = () => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(this.inFlightTimer)
      this.inFlightTimer = undefined
      this.refreshing = false
      if (!this.disposed && this.keys.size > 0) {
        this.schedule()
      }
    }
    this.inFlightTimer = setTimeout(finish, this.inFlightTimeoutMs)
    void Promise.resolve(result).then(finish, finish)
  }

  dispose(): void {
    this.disposed = true
    clearTimeout(this.timer)
    this.timer = undefined
    this.timerForCooldown = false
    clearTimeout(this.inFlightTimer)
    this.inFlightTimer = undefined
    this.keys.clear()
    this.reasons = []
    this.forceAll = false
    this.refreshing = false
    this.recentRefreshes = []
    this.suppressedUntil = 0
  }

  private schedule(delay = this.delayMs, forCooldown = false): void {
    if (!this.disposed && !this.timer) {
      this.timerForCooldown = forCooldown
      this.timer = setTimeout(() => {
        this.flush()
      }, delay)
    }
  }
}
