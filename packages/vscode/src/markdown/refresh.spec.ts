import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type RefreshHost, DeferredRefreshQueue, RefreshScheduler } from './refresh.ts'

describe('RefreshScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('coalesces multiple project notifications within the delay window', () => {
    const refresh = vi.fn<(reason: string) => void>()
    const host: RefreshHost = {
      documentsReferencing: (keys) => (keys.includes('shop') ? ['file:///ws/README.md'] : []),
      hasOpenPreview: () => true,
      isDocumentOpen: (doc) => doc === 'file:///ws/README.md',
      refresh,
    }
    const scheduler = new RefreshScheduler(host, 5)

    scheduler.projectsChanged(['shop'], 'edit 1')
    scheduler.projectsChanged(['billing'], 'edit 2')
    scheduler.projectsChanged(['shop'], 'edit 1')

    expect(refresh).not.toHaveBeenCalled()
    vi.advanceTimersByTime(5)

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith('edit 1; edit 2')
  })

  it('skips refresh when no preview is open or no open document references changed projects', () => {
    const refresh = vi.fn<(reason: string) => void>()
    let hasPreview = false
    let docs = ['file:///ws/README.md']
    const host: RefreshHost = {
      documentsReferencing: () => docs,
      hasOpenPreview: () => hasPreview,
      isDocumentOpen: (doc) => doc === 'file:///ws/README.md',
      refresh,
    }
    const scheduler = new RefreshScheduler(host, 5)

    scheduler.projectsChanged(['shop'], 'no preview')
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()

    hasPreview = true
    docs = ['file:///ws/closed.md']
    scheduler.projectsChanged(['shop'], 'unrelated doc')
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()

    scheduler.refreshAll('config changed')
    vi.advanceTimersByTime(5)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith('config changed')
  })

  it('cancels pending timers on dispose', () => {
    const refresh = vi.fn<(reason: string) => void>()
    const scheduler = new RefreshScheduler(
      {
        documentsReferencing: () => ['file:///ws/README.md'],
        hasOpenPreview: () => true,
        isDocumentOpen: () => true,
        refresh,
      },
      10,
    )
    scheduler.projectsChanged(['shop'], 'edit')
    scheduler.dispose()
    vi.advanceTimersByTime(20)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('skips unforced refreshAll when no documents are tracked, and honors force', () => {
    const refresh = vi.fn<(reason: string) => void>()
    let tracked = false
    const scheduler = new RefreshScheduler(
      {
        documentsReferencing: () => [],
        hasOpenPreview: () => true,
        hasTrackedDocuments: () => tracked,
        isDocumentOpen: () => true,
        refresh,
      },
      5,
    )

    scheduler.refreshAll('config changed')
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()

    scheduler.refreshAll('enabled toggled', { force: true })
    vi.advanceTimersByTime(5)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledWith('enabled toggled')

    tracked = true
    scheduler.refreshAll('config changed')
    vi.advanceTimersByTime(5)
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('ignores synchronous re-entrant refreshes triggered during render', () => {
    const refresh = vi.fn<(reason: string) => void>()
    const scheduler = new RefreshScheduler(
      {
        documentsReferencing: () => ['file:///ws/README.md'],
        hasOpenPreview: () => true,
        isDocumentOpen: () => true,
        refresh,
      },
      5,
    )

    scheduler.beginRender()
    scheduler.projectsChanged(['shop'], 're-entrant')
    scheduler.refreshAll('re-entrant all', { force: true })
    scheduler.endRender()

    vi.advanceTimersByTime(10)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('serializes overlapping async refreshes and trips circuit breaker on rapid loops', async () => {
    let resolveInFlight: (() => void) | undefined
    const refresh = vi.fn<(reason: string) => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          resolveInFlight = resolve
        }),
    )
    const onLoopSuppressed = vi.fn<(reason: string) => void>()
    const scheduler = new RefreshScheduler(
      {
        documentsReferencing: () => ['file:///ws/README.md'],
        hasOpenPreview: () => true,
        isDocumentOpen: () => true,
        refresh,
        onLoopSuppressed,
      },
      {
        delayMs: 5,
        maxRefreshesInWindow: 2,
        windowMs: 1000,
        cooldownMs: 500,
        inFlightTimeoutMs: 1000,
      },
    )

    scheduler.projectsChanged(['shop'], 'first')
    vi.advanceTimersByTime(5)
    expect(refresh).toHaveBeenCalledTimes(1)

    // Overlap while first refresh is still in flight
    scheduler.projectsChanged(['shop'], 'second')
    vi.advanceTimersByTime(20)
    expect(refresh).toHaveBeenCalledTimes(1)

    resolveInFlight?.()
    await Promise.resolve()
    await Promise.resolve()

    vi.advanceTimersByTime(5)
    expect(refresh).toHaveBeenCalledTimes(2)
    resolveInFlight?.()
    await Promise.resolve()
    await Promise.resolve()

    // 3rd refresh within windowMs hits maxRefreshesInWindow (2) and is deferred until cooldown/window opens
    scheduler.projectsChanged(['shop'], 'loop-3')
    vi.advanceTimersByTime(5)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(onLoopSuppressed).toHaveBeenCalledWith('loop-3')

    // Trailing suppressed update flushes automatically after window/cooldown elapses with no new trigger
    vi.advanceTimersByTime(1000)
    expect(refresh).toHaveBeenCalledTimes(3)
    expect(refresh).toHaveBeenLastCalledWith('loop-3')
  })

  it('allows force refresh during cooldown (e.g. disabling preview) without dropping it', () => {
    const refresh = vi.fn<(reason: string) => void>()
    const onLoopSuppressed = vi.fn<(reason: string) => void>()
    const scheduler = new RefreshScheduler({
      documentsReferencing: () => ['file:///ws/README.md'],
      hasOpenPreview: () => true,
      hasTrackedDocuments: () => false,
      isDocumentOpen: () => true,
      refresh,
      onLoopSuppressed,
    })

    for (let i = 1; i <= 8; i++) {
      scheduler.projectsChanged(['shop'], `burst-${i}`)
      vi.advanceTimersByTime(50)
    }
    expect(refresh).toHaveBeenCalledTimes(8)
    expect(onLoopSuppressed).not.toHaveBeenCalled()

    // A 9th normal refresh trips the circuit breaker and enters cooldown
    scheduler.projectsChanged(['shop'], 'burst-9')
    vi.advanceTimersByTime(50)
    expect(refresh).toHaveBeenCalledTimes(8)
    expect(onLoopSuppressed).toHaveBeenCalledTimes(1)

    // Forced refresh (like disabling the feature) bypasses cooldown and executes promptly
    scheduler.refreshAll('likec4.markdownPreview disabled', { force: true })
    vi.advanceTimersByTime(50)
    expect(refresh).toHaveBeenCalledTimes(9)
    expect(refresh).toHaveBeenLastCalledWith('burst-9; likec4.markdownPreview disabled')
  })

  it('delivers the final suppressed model update after cooldown with no further triggers', () => {
    const refresh = vi.fn<(reason: string) => void>()
    const onLoopSuppressed = vi.fn<(reason: string) => void>()
    const scheduler = new RefreshScheduler({
      documentsReferencing: () => ['file:///ws/README.md'],
      hasOpenPreview: () => true,
      isDocumentOpen: () => true,
      refresh,
      onLoopSuppressed,
    })

    for (let i = 1; i <= 8; i++) {
      scheduler.projectsChanged(['shop'], `edit-${i}`)
      vi.advanceTimersByTime(50)
    }
    expect(refresh).toHaveBeenCalledTimes(8)

    scheduler.projectsChanged(['shop'], 'final-edit')
    vi.advanceTimersByTime(50)
    expect(refresh).toHaveBeenCalledTimes(8)
    expect(onLoopSuppressed).toHaveBeenCalledWith('final-edit')

    // After 2.1s cooldown/window passes with zero new triggers, the suppressed final update fires
    vi.advanceTimersByTime(2100)
    expect(refresh).toHaveBeenCalledTimes(9)
    expect(refresh).toHaveBeenLastCalledWith('final-edit')
  })

  it('uses a monotonic clock so wall-clock jumps do not extend cooldown', () => {
    let mono = 1000
    const refresh = vi.fn<(reason: string) => void>()
    const scheduler = new RefreshScheduler(
      {
        documentsReferencing: () => ['file:///ws/README.md'],
        hasOpenPreview: () => true,
        isDocumentOpen: () => true,
        refresh,
      },
      { delayMs: 50, maxRefreshesInWindow: 2, windowMs: 1000, cooldownMs: 1000, now: () => mono },
    )

    scheduler.projectsChanged(['shop'], 'r1')
    mono += 50
    vi.advanceTimersByTime(50)
    scheduler.projectsChanged(['shop'], 'r2')
    mono += 50
    vi.advanceTimersByTime(50)
    expect(refresh).toHaveBeenCalledTimes(2)

    // Simulate wall-clock jumping backward while monotonic clock advances normally
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(0)
    try {
      scheduler.projectsChanged(['shop'], 'r3')
      mono += 50
      vi.advanceTimersByTime(50)
      expect(refresh).toHaveBeenCalledTimes(2)

      mono += 1000
      vi.advanceTimersByTime(1000)
      expect(refresh).toHaveBeenCalledTimes(3)
      expect(refresh).toHaveBeenLastCalledWith('r3')
    } finally {
      nowSpy.mockRestore()
    }
  })

  it('notifies onSkippedNoPreview for relevant wildcard and project-scoped refreshes when no preview tab is open', () => {
    const refresh = vi.fn<(reason: string) => void>()
    const onSkippedNoPreview = vi.fn<
      (skipped: { keys: ReadonlyArray<string>; reason: string; force: boolean }) => void
    >()
    let openDocs = ['file:///ws/README.md']
    const scheduler = new RefreshScheduler(
      {
        documentsReferencing: (keys) => (keys.includes('shop') ? ['file:///ws/README.md'] : []),
        hasOpenPreview: () => false,
        hasTrackedDocuments: () => false,
        isDocumentOpen: (doc) => openDocs.includes(doc),
        refresh,
        onSkippedNoPreview,
      },
      5,
    )

    // Unforced refreshAll with no tracked documents is ignored cleanly
    scheduler.refreshAll('untracked')
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()
    expect(onSkippedNoPreview).not.toHaveBeenCalled()

    // Unreferenced project change is ignored cleanly
    scheduler.projectsChanged(['other'], 'unrelated project')
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()
    expect(onSkippedNoPreview).not.toHaveBeenCalled()

    // Forced refresh when no preview is open notifies onSkippedNoPreview
    scheduler.refreshAll('no workspace sources', { force: true })
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()
    expect(onSkippedNoPreview).toHaveBeenCalledTimes(1)
    expect(onSkippedNoPreview).toHaveBeenCalledWith({
      keys: ['*'],
      reason: 'no workspace sources',
      force: true,
    })

    // Normal project-scoped update for an open document also notifies onSkippedNoPreview
    scheduler.projectsChanged(['shop'], 'initial load')
    vi.advanceTimersByTime(5)
    expect(refresh).not.toHaveBeenCalled()
    expect(onSkippedNoPreview).toHaveBeenCalledTimes(2)
    expect(onSkippedNoPreview).toHaveBeenLastCalledWith({
      keys: ['shop'],
      reason: 'initial load',
      force: false,
    })

    // Closed referencing document does not trigger onSkippedNoPreview
    openDocs = []
    scheduler.projectsChanged(['shop'], 'closed doc update')
    vi.advanceTimersByTime(5)
    expect(onSkippedNoPreview).toHaveBeenCalledTimes(2)
  })
})

describe('DeferredRefreshQueue', () => {
  it('defers disable refreshes across missed preview tabs, re-defers on repeat skips, and clears closed docs', () => {
    const queue = new DeferredRefreshQueue()
    const docRefs = new Map<string, Set<string>>()

    queue.noteDisableScheduled(['file:///ws/A.md'], 'likec4.markdownPreview disabled')
    queue.recordSkipped(
      { keys: ['*'], reason: 'likec4.markdownPreview disabled', force: true },
      { enabled: false, docRefs, isDocumentOpen: () => true },
    )

    // Draining while still disabled surfaces the single deferred disable refresh
    expect(queue.drainForPreviewOpen({ enabled: false, docRefs, isDocumentOpen: () => true })).toEqual({
      disable: {
        reason: 'likec4.markdownPreview disabled',
        docs: ['file:///ws/A.md'],
      },
    })

    // Second drain is empty once moved back to pending unless skipped again
    expect(queue.drainForPreviewOpen({ enabled: false, docRefs, isDocumentOpen: () => true })).toEqual({})

    // If skipped again before flushing (e.g. tab closed before delay), it re-defers
    queue.recordSkipped(
      { keys: ['*'], reason: 'likec4.markdownPreview disabled', force: true },
      { enabled: false, docRefs, isDocumentOpen: () => true },
    )

    // Closing the waiting document cancels the deferred disable refresh
    queue.clearDocument('file:///ws/A.md')
    expect(queue.drainForPreviewOpen({ enabled: false, docRefs, isDocumentOpen: () => true })).toEqual({})
  })
})
