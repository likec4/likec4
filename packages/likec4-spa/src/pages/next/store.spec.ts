import { describe, expect, it, vi } from 'vitest'
import { createDockStore } from './store'

function createStore() {
  const store = createDockStore()
  const changed = vi.fn<(event: { panel: 'left' | 'right'; state: 'open' | 'closed' }) => void>()
  store.on('panelChanged', changed)
  return {
    store,
    changed,
    mode: () => store.getSnapshot().context.right.mode,
    columns: () => store.selectors.gridColumns.get(),
  }
}

describe('dock store: the inspector', () => {
  it('starts pinned, and the toggle closes and pins it', () => {
    const { store, mode, changed } = createStore()
    expect(mode()).toBe('pinned')

    store.trigger.toggleRight()
    expect(mode()).toBe('closed')
    store.trigger.toggleRight()
    expect(mode()).toBe('pinned')
    expect(changed.mock.calls.map(([e]) => e.state)).toEqual(['closed', 'open'])
  })

  it('floats over the diagram when what the user picked opens it, and goes when dismissed', () => {
    const { store, mode, columns } = createStore()
    store.trigger.toggleRight()
    const closedColumns = columns()

    store.trigger.peekRight()
    expect(mode()).toBe('peek')
    // its column stays collapsed: the diagram does not move
    expect(columns()).toBe(closedColumns)

    store.trigger.dismissRight()
    expect(mode()).toBe('closed')
  })

  it('stays pinned: picking and dismissing do not change it', () => {
    const { store, mode } = createStore()
    store.trigger.peekRight()
    store.trigger.dismissRight()
    expect(mode()).toBe('pinned')
  })

  it('is kept by its pin, or closed by the toggle', () => {
    const { store, mode, columns } = createStore()
    store.trigger.toggleRight()
    const closedColumns = columns()

    store.trigger.peekRight()
    store.trigger.pinRight()
    expect(mode()).toBe('pinned')
    expect(columns()).not.toBe(closedColumns)
    store.trigger.dismissRight()
    expect(mode()).toBe('pinned')

    store.trigger.toggleRight()
    store.trigger.peekRight()
    store.trigger.toggleRight()
    expect(mode()).toBe('closed')
  })

  it('is hidden by a walkthrough and put back pinned; a floating one comes back closed', () => {
    const { store, mode } = createStore()
    store.trigger.suspendRight({ state: 'hide' })
    expect(mode()).toBe('closed')
    store.trigger.suspendRight({ state: 'restore' })
    expect(mode()).toBe('pinned')

    store.trigger.toggleRight()
    store.trigger.peekRight()
    store.trigger.suspendRight({ state: 'hide' })
    store.trigger.suspendRight({ state: 'restore' })
    expect(mode()).toBe('closed')
  })
})
