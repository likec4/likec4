import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type DockEvent,
  type DockState,
  type TabLayout,
  DockStorage,
  initialDock,
  reduceDock,
  selectGridColumns,
  selectLeftWidth,
  WALKTHROUGH_WIDTH,
} from './dock'

/**
 * The dock as the shell keeps it, changed by its events
 */
function createDock(dock: DockState = initialDock) {
  let state = dock
  const send = (event: DockEvent) => {
    state = reduceDock(state, event)
  }
  return {
    send,
    get state() {
      return state
    },
    mode: () => state.right.mode,
    columns: () => selectGridColumns(state),
    followTab: (layout: Partial<TabLayout>) =>
      send({
        type: 'dock.followTab',
        layout: { walkthrough: false, leftOpen: false, inspectorHidden: false, ...layout },
      }),
  }
}

describe('dock: the inspector', () => {
  it('starts pinned, and the toggle closes and pins it', () => {
    const dock = createDock()
    expect(dock.mode()).toBe('pinned')

    dock.send({ type: 'dock.toggleRight' })
    expect(dock.mode()).toBe('closed')
    dock.send({ type: 'dock.toggleRight' })
    expect(dock.mode()).toBe('pinned')
  })

  it('floats over the diagram when what the user picked opens it, and goes when dismissed', () => {
    const dock = createDock()
    dock.send({ type: 'dock.toggleRight' })
    const closedColumns = dock.columns()

    dock.send({ type: 'dock.peekRight' })
    expect(dock.mode()).toBe('peek')
    // its column stays collapsed: the diagram does not move
    expect(dock.columns()).toBe(closedColumns)

    dock.send({ type: 'dock.dismissRight' })
    expect(dock.mode()).toBe('closed')
  })

  it('stays pinned: picking and dismissing do not change it', () => {
    const dock = createDock()
    const pinned = dock.state
    dock.send({ type: 'dock.peekRight' })
    dock.send({ type: 'dock.dismissRight' })
    // the same state: nothing changed
    expect(dock.state).toBe(pinned)
  })

  it('is kept by its pin, or closed by the toggle', () => {
    const dock = createDock()
    dock.send({ type: 'dock.toggleRight' })
    const closedColumns = dock.columns()

    dock.send({ type: 'dock.peekRight' })
    dock.send({ type: 'dock.pinRight' })
    expect(dock.mode()).toBe('pinned')
    expect(dock.columns()).not.toBe(closedColumns)
    dock.send({ type: 'dock.dismissRight' })
    expect(dock.mode()).toBe('pinned')

    dock.send({ type: 'dock.toggleRight' })
    dock.send({ type: 'dock.peekRight' })
    dock.send({ type: 'dock.toggleRight' })
    expect(dock.mode()).toBe('closed')
  })

  it('is hidden by the tab shown and put back as it was, pinned or floating', () => {
    const dock = createDock()
    dock.followTab({ inspectorHidden: true })
    expect(dock.mode()).toBe('closed')
    dock.followTab({ inspectorHidden: false })
    expect(dock.mode()).toBe('pinned')

    dock.send({ type: 'dock.toggleRight' })
    dock.send({ type: 'dock.peekRight' })
    dock.followTab({ inspectorHidden: true })
    expect(dock.mode()).toBe('closed')
    dock.followTab({ inspectorHidden: false })
    expect(dock.mode()).toBe('peek')
  })

  it('does not float again after a walkthrough, or when dismissed while hidden (another tab)', () => {
    const dock = createDock()
    dock.send({ type: 'dock.toggleRight' })
    dock.send({ type: 'dock.peekRight' })
    // the walkthrough starts over the relationships
    dock.followTab({ inspectorHidden: true })
    dock.followTab({ inspectorHidden: true, walkthrough: true })
    dock.followTab({ inspectorHidden: false })
    expect(dock.mode()).toBe('closed')

    dock.send({ type: 'dock.peekRight' })
    dock.followTab({ inspectorHidden: true })
    dock.send({ type: 'dock.dismissRight' })
    dock.followTab({ inspectorHidden: false })
    expect(dock.mode()).toBe('closed')
  })

  it('stays as the user opens it while hidden, until the tab puts it back', () => {
    const dock = createDock()
    dock.followTab({ inspectorHidden: true })
    // picked over the relationships
    dock.send({ type: 'dock.peekRight' })
    // the left dock of the tab moves: the inspector stays
    dock.followTab({ inspectorHidden: true, leftOpen: true })
    expect(dock.mode()).toBe('peek')

    dock.followTab({ inspectorHidden: false, leftOpen: true })
    expect(dock.mode()).toBe('pinned')
  })
})

describe('dock: the tab shown', () => {
  it('follows its left dock, with another width during a walkthrough', () => {
    const dock = createDock()
    dock.followTab({ leftOpen: true })
    const columns = dock.columns()
    expect(dock.state.left.open).toBe(true)

    dock.followTab({ leftOpen: true, walkthrough: true, inspectorHidden: true })
    expect(dock.columns()).not.toBe(columns)

    dock.followTab({ leftOpen: false })
    expect(dock.state).toMatchObject({ walkthrough: false, left: { open: false } })
  })

  it('resizes the steps of a walkthrough apart from the views', () => {
    const dock = createDock()
    dock.followTab({ leftOpen: true })
    dock.send({ type: 'dock.resizeLeft', width: 250 })

    dock.followTab({ leftOpen: true, walkthrough: true })
    expect(selectLeftWidth(dock.state)).toBe(WALKTHROUGH_WIDTH.default)
    // narrower than the default, and wider than the views can be
    dock.send({ type: 'dock.resizeLeft', width: 320 })
    expect(selectLeftWidth(dock.state)).toBe(320)
    dock.send({ type: 'dock.resizeLeft', width: 600 })
    expect(selectLeftWidth(dock.state)).toBe(600)

    dock.followTab({ leftOpen: true })
    expect(selectLeftWidth(dock.state)).toBe(250)
    dock.followTab({ leftOpen: true, walkthrough: true })
    expect(selectLeftWidth(dock.state)).toBe(600)
  })
})

describe('dock: the left dock', () => {
  it('lists the views, or the elements when asked', () => {
    const dock = createDock()
    expect(dock.state.left.section).toBe('views')

    dock.send({ type: 'dock.showLeftSection', section: 'elements' })
    expect(dock.state.left.section).toBe('elements')

    // whatever the tab shown does to it
    dock.followTab({ leftOpen: true, walkthrough: true })
    dock.followTab({ leftOpen: false })
    expect(dock.state.left.section).toBe('elements')

    const state = dock.state
    dock.send({ type: 'dock.showLeftSection', section: 'elements' })
    expect(dock.state).toBe(state)
  })
})

describe('dock: storage', () => {
  let stored: Map<string, string>
  beforeEach(() => {
    stored = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the widths, the left dock and the pinned inspector, not a floating one', () => {
    DockStorage.write({
      ...initialDock,
      left: { open: true, width: 320, walkthroughWidth: 500, section: 'elements' },
      right: { mode: 'peek', width: 400 },
      search: true,
    })
    expect(DockStorage.read()).toEqual({
      ...initialDock,
      left: { open: true, width: 320, walkthroughWidth: 500, section: 'elements' },
      right: { mode: 'closed', width: 400 },
    })
  })

  it('keeps the inspector the tab hid as it was', () => {
    DockStorage.write({ ...initialDock, right: { mode: 'closed', width: 400, hiddenFrom: 'pinned' } })
    expect(DockStorage.read().right).toEqual({ mode: 'pinned', width: 400 })
  })

  it('reads a value stored before the modes, and starts over from one it does not know', () => {
    stored.set('likec4.next.dock-shell', JSON.stringify({ version: 1, context: { right: { open: false } } }))
    expect(DockStorage.read().right).toEqual({ mode: 'closed', width: initialDock.right.width })

    // stored before the left dock listed the elements
    stored.set(
      'likec4.next.dock-shell',
      JSON.stringify({ version: 1, context: { left: { open: true, width: 320, walkthroughWidth: 500 } } }),
    )
    expect(DockStorage.read().left).toEqual({ open: true, width: 320, walkthroughWidth: 500, section: 'views' })

    stored.set('likec4.next.dock-shell', '{ not json')
    expect(DockStorage.read()).toBe(initialDock)
  })
})
