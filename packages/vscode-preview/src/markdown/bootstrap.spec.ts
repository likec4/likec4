import { describe, expect, it, vi } from 'vitest'
import { createRuntimeStarter, installMarkdownBootstrap } from './bootstrap.ts'

function createFakeEnv(hasHostInitially: boolean) {
  let hasHost = hasHostInitially
  const listeners = new Map<string, Set<() => void>>()
  const doc = {
    querySelector: vi.fn<(selector: string) => Element | null>(
      (selector) => (selector === '.likec4-view' && hasHost ? ({} as Element) : null),
    ),
  } as unknown as Document
  const win = {
    addEventListener: vi.fn<(type: string, cb: () => void) => void>((type, cb) => {
      let set = listeners.get(type)
      if (!set) {
        set = new Set()
        listeners.set(type, set)
      }
      set.add(cb)
    }),
    removeEventListener: vi.fn<(type: string, cb: () => void) => void>((type, cb) => {
      listeners.get(type)?.delete(cb)
    }),
  }
  return {
    doc,
    win,
    setHasHost: (next: boolean) => {
      hasHost = next
    },
    emit: (type: string) => {
      for (const cb of Array.from(listeners.get(type) ?? [])) {
        cb()
      }
    },
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0,
  }
}

describe('installMarkdownBootstrap', () => {
  it('does not activate when no .likec4-view host exists', () => {
    const env = createFakeEnv(false)
    const activate = vi.fn<() => void>()

    installMarkdownBootstrap({
      doc: env.doc,
      win: env.win,
      hasStarted: () => false,
      activate,
    })

    expect(activate).not.toHaveBeenCalled()
    expect(env.listenerCount('vscode.markdown.updateContent')).toBe(1)

    env.emit('vscode.markdown.updateContent')
    expect(activate).not.toHaveBeenCalled()
    expect(env.listenerCount('vscode.markdown.updateContent')).toBe(1)
  })

  it('activates immediately when a .likec4-view host is present', () => {
    const env = createFakeEnv(true)
    const activate = vi.fn<() => void>()

    installMarkdownBootstrap({
      doc: env.doc,
      win: env.win,
      hasStarted: () => false,
      activate,
    })

    expect(activate).toHaveBeenCalledTimes(1)
    expect(env.listenerCount('vscode.markdown.updateContent')).toBe(0)
  })

  it('activates once when vscode.markdown.updateContent introduces a .likec4-view host', () => {
    const env = createFakeEnv(false)
    let started = false
    const activate = vi.fn<() => void>(() => {
      started = true
    })

    installMarkdownBootstrap({
      doc: env.doc,
      win: env.win,
      hasStarted: () => started,
      activate,
    })

    expect(activate).not.toHaveBeenCalled()

    env.setHasHost(true)
    env.emit('vscode.markdown.updateContent')
    expect(activate).toHaveBeenCalledTimes(1)
    expect(env.listenerCount('vscode.markdown.updateContent')).toBe(0)

    env.emit('vscode.markdown.updateContent')
    expect(activate).toHaveBeenCalledTimes(1)
  })
})

describe('createRuntimeStarter', () => {
  it('stays idle for plain Markdown and recovers when blocks reappear after failed start with block removal', async () => {
    vi.useFakeTimers()
    try {
      const env = createFakeEnv(true)
      const onError = vi.fn<(err: unknown) => void>()
      const onExhausted = vi.fn<() => void>()
      const onStarted = vi.fn<() => void>()

      let attempt = 0
      const loadAndStart = vi.fn<() => Promise<void>>(async () => {
        attempt++
        if (attempt === 1) {
          // Last diagram block removed while initial startup is failing
          env.setHasHost(false)
          throw new Error('transient import failure')
        }
      })

      const starter = createRuntimeStarter({
        doc: env.doc,
        win: env.win,
        retryDelaysMs: [500, 1500],
        loadAndStart,
        onStarted,
        onError,
        onExhausted,
      })

      installMarkdownBootstrap({
        doc: env.doc,
        win: env.win,
        hasStarted: () => starter.isStarted(),
        activate: () => starter.start(),
      })

      await vi.runAllTimersAsync()
      expect(loadAndStart).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledTimes(1)
      expect(onExhausted).not.toHaveBeenCalled()
      expect(starter.isStarted()).toBe(false)

      // Plain Markdown update must keep runtime idle and preserve recovery listener
      env.emit('vscode.markdown.updateContent')
      await vi.advanceTimersByTimeAsync(2500)
      expect(loadAndStart).toHaveBeenCalledTimes(1)
      expect(env.listenerCount('vscode.markdown.updateContent')).toBe(1)

      // Re-adding a diagram block recovers without reopening the preview window
      env.setHasHost(true)
      env.emit('vscode.markdown.updateContent')
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(2)
      expect(starter.isStarted()).toBe(true)
      expect(onStarted).toHaveBeenCalledTimes(1)
      expect(env.listenerCount('vscode.markdown.updateContent')).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('recovers when all blocks are removed before scheduled first start and then re-added later', async () => {
    vi.useFakeTimers()
    try {
      const env = createFakeEnv(true)
      const loadAndStart = vi.fn<() => Promise<void>>(async () => {})
      const onStarted = vi.fn<() => void>()

      const starter = createRuntimeStarter({
        doc: env.doc,
        win: env.win,
        loadAndStart,
        onStarted,
      })

      installMarkdownBootstrap({
        doc: env.doc,
        win: env.win,
        hasStarted: () => starter.isStarted(),
        activate: () => {
          setTimeout(() => starter.start(), 0)
        },
      })

      // Hosts removed before the scheduled first start callback executes (no exception thrown)
      env.setHasHost(false)
      await vi.advanceTimersByTimeAsync(10)
      expect(loadAndStart).not.toHaveBeenCalled()
      expect(starter.isStarted()).toBe(false)

      // Plain Markdown update keeps runtime idle
      env.emit('vscode.markdown.updateContent')
      await vi.advanceTimersByTimeAsync(500)
      expect(loadAndStart).not.toHaveBeenCalled()
      expect(starter.isStarted()).toBe(false)

      // Re-adding a block + content update starts interactive runtime cleanly
      env.setHasHost(true)
      env.emit('vscode.markdown.updateContent')
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(1)
      expect(starter.isStarted()).toBe(true)
      expect(onStarted).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not let continuous updates while blocks stay present bypass retry backoff or exhaustion', async () => {
    vi.useFakeTimers()
    try {
      const env = createFakeEnv(true)
      const onExhausted = vi.fn<() => void>()
      let fail = true
      const loadAndStart = vi.fn<() => Promise<void>>(async () => {
        if (fail) {
          throw new Error('persistent failure')
        }
      })

      const starter = createRuntimeStarter({
        doc: env.doc,
        win: env.win,
        retryDelaysMs: [500, 1500],
        loadAndStart,
        onStarted: () => {},
        onExhausted,
      })

      starter.start()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(1)

      // 15 rapid content updates spaced 10ms apart while hosts remain present
      for (let i = 0; i < 15; i++) {
        await vi.advanceTimersByTimeAsync(10)
        env.emit('vscode.markdown.updateContent')
      }
      expect(loadAndStart).toHaveBeenCalledTimes(1)
      expect(onExhausted).not.toHaveBeenCalled()

      // First retry after 500ms total
      await vi.advanceTimersByTimeAsync(350)
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(2)
      expect(onExhausted).not.toHaveBeenCalled()

      // Second (final) retry after 1500ms -> exhausted called once
      await vi.advanceTimersByTimeAsync(1500)
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(3)
      expect(onExhausted).toHaveBeenCalledTimes(1)

      // Removing all blocks then re-adding starts a fresh recovery round
      fail = false
      env.setHasHost(false)
      env.emit('vscode.markdown.updateContent')
      env.setHasHost(true)
      env.emit('vscode.markdown.updateContent')
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(4)
      expect(starter.isStarted()).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('ignores duplicate or late start() triggers while retry timer is pending or after exhaustion', async () => {
    vi.useFakeTimers()
    try {
      const env = createFakeEnv(true)
      const onExhausted = vi.fn<() => void>()
      const loadAndStart = vi.fn<() => Promise<void>>(async () => {
        throw new Error('persistent failure')
      })

      const starter = createRuntimeStarter({
        doc: env.doc,
        win: env.win,
        retryDelaysMs: [500, 1500],
        loadAndStart,
        onStarted: () => {},
        onExhausted,
      })

      starter.start()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(1)

      // Late load firing while backoff retryTimer is pending must not trigger an extra attempt
      starter.start()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(1)

      await vi.advanceTimersByTimeAsync(500)
      await Promise.resolve()
      await vi.advanceTimersByTimeAsync(1500)
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(3)
      expect(onExhausted).toHaveBeenCalledTimes(1)

      // Late load firing after retries are already exhausted must keep attempts at 3
      starter.start()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(3)
      expect(onExhausted).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('recovers and retries when loadAndStart throws synchronously', async () => {
    vi.useFakeTimers()
    try {
      const env = createFakeEnv(true)
      const onStarted = vi.fn<() => void>()
      const onError = vi.fn<(err: unknown) => void>()
      let attempt = 0
      const loadAndStart = vi.fn<() => Promise<void>>(() => {
        attempt++
        if (attempt === 1) {
          throw new Error('sync boom')
        }
        return Promise.resolve()
      })

      const starter = createRuntimeStarter({
        doc: env.doc,
        win: env.win,
        retryDelaysMs: [500],
        loadAndStart,
        onStarted,
        onError,
      })

      starter.start()
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledTimes(1)
      expect(starter.isStarted()).toBe(false)

      await vi.advanceTimersByTimeAsync(500)
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(2)
      expect(starter.isStarted()).toBe(true)
      expect(onStarted).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('starts a fresh recovery round if blocks are removed and re-added while loadAndStart is pending', async () => {
    vi.useFakeTimers()
    try {
      const env = createFakeEnv(true)
      const onStarted = vi.fn<() => void>()
      const onExhausted = vi.fn<() => void>()
      let rejectPending: ((err: Error) => void) | undefined
      let calls = 0
      const loadAndStart = vi.fn<() => Promise<void>>(() => {
        calls++
        if (calls === 1) {
          return new Promise<void>((_, reject) => {
            rejectPending = reject
          })
        }
        return Promise.resolve()
      })

      const starter = createRuntimeStarter({
        doc: env.doc,
        win: env.win,
        retryDelaysMs: [500, 1500],
        loadAndStart,
        onStarted,
        onExhausted,
      })

      starter.start()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(1)

      // Remove and re-add hosts while the initial loadAndStart promise is still pending
      env.setHasHost(false)
      env.emit('vscode.markdown.updateContent')
      env.setHasHost(true)
      env.emit('vscode.markdown.updateContent')
      expect(loadAndStart).toHaveBeenCalledTimes(1)

      // Rejecting the initial promise must immediately trigger a fresh recovery attempt without backoff wait
      rejectPending?.(new Error('stale pending failure'))
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(2)
      expect(starter.isStarted()).toBe(true)
      expect(onStarted).toHaveBeenCalledTimes(1)
      expect(onExhausted).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})
