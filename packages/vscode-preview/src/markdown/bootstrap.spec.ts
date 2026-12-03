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
})
