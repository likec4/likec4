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

export interface DeferredRefreshContext {
  readonly enabled: boolean
  readonly docRefs: ReadonlyMap<string, ReadonlySet<string>>
  isDocumentOpen(docUri: string): boolean
}

export interface DrainedDeferredRefreshes {
  readonly disable?: { readonly reason: string; readonly docs: string[] } | undefined
  readonly wildcard?: { readonly reason: string; readonly force: boolean; readonly docs: string[] } | undefined
  readonly projects?: { readonly keys: string[]; readonly reason: string } | undefined
}

interface DeferredDocEntry {
  all: boolean
  force: boolean
  projectKeys: Set<string>
  reasons: Set<string>
}

/**
 * Tracks per-document preview refreshes that could not be dispatched yet because
 * VS Code had not registered any open Markdown preview tab when flush ran.
 */
export class DeferredRefreshQueue {
  private readonly pendingWildcardDocs = new Set<string>()
  private pendingWildcardUntrackedForce = false
  private readonly deferredDocs = new Map<string, DeferredDocEntry>()
  private deferredUntrackedForceReason: string | null = null
  private readonly pendingDisableDocs = new Set<string>()
  private readonly deferredDisableDocs = new Set<string>()
  private deferredDisableReason = 'likec4.markdownPreview disabled'

  noteWildcardScheduled(docs: ReadonlyArray<string>, force: boolean): void {
    for (const docKey of docs) {
      this.pendingWildcardDocs.add(docKey)
    }
    if (force && docs.length === 0) {
      this.pendingWildcardUntrackedForce = true
    }
  }

  noteDisableScheduled(docs: ReadonlyArray<string>, reason = 'likec4.markdownPreview disabled'): void {
    for (const docKey of docs) {
      this.pendingDisableDocs.add(docKey)
    }
    if (reason) {
      this.deferredDisableReason = reason
    }
  }

  recordSkipped(skipped: SkippedNoPreviewRefresh, ctx: DeferredRefreshContext): void {
    const isWildcard = skipped.keys.includes('*')
    if (!ctx.enabled) {
      if (isWildcard && skipped.force && this.pendingDisableDocs.size > 0) {
        for (const docKey of this.pendingDisableDocs) {
          this.deferredDisableDocs.add(docKey)
        }
        this.pendingDisableDocs.clear()
        if (skipped.reason) {
          this.deferredDisableReason = skipped.reason
        }
      }
      return
    }

    if (isWildcard) {
      for (const docKey of this.pendingWildcardDocs) {
        const entry = this.getOrCreateDoc(docKey)
        entry.all = true
        entry.force ||= skipped.force
        if (skipped.reason) {
          entry.reasons.add(skipped.reason)
        }
      }
      this.pendingWildcardDocs.clear()
      if (this.pendingWildcardUntrackedForce) {
        this.pendingWildcardUntrackedForce = false
        if (skipped.force) {
          this.deferredUntrackedForceReason = this.deferredUntrackedForceReason
            ? `${this.deferredUntrackedForceReason}; ${skipped.reason}`
            : skipped.reason
        }
      }
    }

    const projectKeys = skipped.keys.filter((k) => k !== '*')
    if (projectKeys.length > 0) {
      for (const [docKey, referenced] of ctx.docRefs) {
        if (!ctx.isDocumentOpen(docKey)) {
          continue
        }
        const matched = projectKeys.filter((k) => referenced.has(k))
        if (matched.length === 0) {
          continue
        }
        const entry = this.getOrCreateDoc(docKey)
        for (const k of matched) {
          entry.projectKeys.add(k)
        }
        if (skipped.reason) {
          entry.reasons.add(skipped.reason)
        }
      }
    }
  }

  drainForPreviewOpen(ctx: DeferredRefreshContext): DrainedDeferredRefreshes {
    if (!ctx.enabled) {
      if (this.deferredDisableDocs.size === 0) {
        return {}
      }
      const docs = [...this.deferredDisableDocs]
      for (const docKey of docs) {
        this.pendingDisableDocs.add(docKey)
      }
      this.deferredDisableDocs.clear()
      return {
        disable: {
          reason: this.deferredDisableReason,
          docs,
        },
      }
    }

    const wildcardDocs: string[] = []
    let needForce = false
    const allReasons = new Set<string>()
    const projectKeys = new Set<string>()
    const projectReasons = new Set<string>()

    for (const [docKey, entry] of this.deferredDocs) {
      if (entry.all) {
        wildcardDocs.push(docKey)
        needForce ||= entry.force
        for (const reason of entry.reasons) {
          allReasons.add(reason)
        }
      } else if (entry.projectKeys.size > 0 && ctx.isDocumentOpen(docKey)) {
        const referenced = ctx.docRefs.get(docKey)
        if (!referenced || referenced.size === 0) {
          continue
        }
        let hasMatched = false
        for (const key of entry.projectKeys) {
          if (referenced.has(key)) {
            projectKeys.add(key)
            hasMatched = true
          }
        }
        if (hasMatched) {
          for (const reason of entry.reasons) {
            projectReasons.add(reason)
          }
        }
      }
    }

    const untrackedForceReason = this.deferredUntrackedForceReason
    this.deferredDocs.clear()
    this.deferredUntrackedForceReason = null

    let wildcard: DrainedDeferredRefreshes['wildcard']
    if (wildcardDocs.length > 0 || untrackedForceReason !== null) {
      if (untrackedForceReason !== null) {
        needForce = true
        if (untrackedForceReason) {
          allReasons.add(untrackedForceReason)
        }
      }
      wildcard = {
        reason: [...allReasons].join('; ') || 'preview opened',
        force: needForce,
        docs: wildcardDocs,
      }
    }

    const projects = projectKeys.size > 0
      ? {
        keys: [...projectKeys],
        reason: [...projectReasons].join('; ') || 'preview opened',
      }
      : undefined

    return {
      ...(wildcard ? { wildcard } : {}),
      ...(projects ? { projects } : {}),
    }
  }

  markRendered(
    docKey: string | undefined,
    hasPendingDiscovery: (docKey: string) => boolean,
    hasAnyPendingDiscovery: () => boolean,
  ): void {
    if (docKey) {
      if (!hasPendingDiscovery(docKey)) {
        this.pendingWildcardDocs.delete(docKey)
        this.deferredDocs.delete(docKey)
      }
    } else if (
      !hasAnyPendingDiscovery()
      && this.pendingWildcardDocs.size === 0
      && this.deferredDocs.size === 0
    ) {
      this.deferredUntrackedForceReason = null
    }
  }

  pruneDocumentProjects(docKey: string, nextRefs: ReadonlySet<string>): void {
    const entry = this.deferredDocs.get(docKey)
    if (!entry) {
      return
    }
    for (const k of entry.projectKeys) {
      if (!nextRefs.has(k)) {
        entry.projectKeys.delete(k)
      }
    }
    if (!entry.all && entry.projectKeys.size === 0) {
      this.deferredDocs.delete(docKey)
    }
  }

  clearDocument(docKey: string): void {
    this.pendingWildcardDocs.delete(docKey)
    this.deferredDocs.delete(docKey)
    this.pendingDisableDocs.delete(docKey)
    this.deferredDisableDocs.delete(docKey)
  }

  clear(): void {
    this.pendingWildcardDocs.clear()
    this.pendingWildcardUntrackedForce = false
    this.deferredDocs.clear()
    this.deferredUntrackedForceReason = null
    this.pendingDisableDocs.clear()
    this.deferredDisableDocs.clear()
    this.deferredDisableReason = 'likec4.markdownPreview disabled'
  }

  private getOrCreateDoc(docKey: string): DeferredDocEntry {
    let entry = this.deferredDocs.get(docKey)
    if (!entry) {
      entry = {
        all: false,
        force: false,
        projectKeys: new Set(),
        reasons: new Set(),
      }
      this.deferredDocs.set(docKey, entry)
    }
    return entry
  }
}
