import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type DockEvent,
  type DockState,
  type TabLayout,
  DockStorage,
  initialDock,
  reduceDock,
  RIGHT_WIDTH,
  selectGridColumns,
  selectLeftWidth,
  selectRightWidth,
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
        layout: { walkthrough: false, leftOpen: false, inspector: 'pinned', inspectorPinned: true, ...layout },
      }),
  }
}

describe('dock: the inspector', () => {
  it('is as the tab shown has it: pinned it takes a column, floating or expanded it takes none', () => {
    const dock = createDock()
    expect(dock.mode()).toBe('pinned')
    const pinnedColumns = dock.columns()

    dock.followTab({ inspector: 'closed', inspectorPinned: false })
    expect(dock.mode()).toBe('closed')
    const closedColumns = dock.columns()
    expect(closedColumns).not.toBe(pinnedColumns)

    // over the diagram, which does not move
    dock.followTab({ inspector: 'peek', inspectorPinned: false })
    expect(dock.mode()).toBe('peek')
    expect(dock.columns()).toBe(closedColumns)

    // in place of the diagram
    dock.followTab({ inspector: 'expanded', inspectorPinned: null })
    expect(dock.mode()).toBe('expanded')
    expect(dock.columns()).toBe(closedColumns)

    dock.followTab({ inspector: 'pinned', inspectorPinned: true })
    expect(dock.columns()).toBe(pinnedColumns)
  })

  it('remembers whether the user keeps it pinned, also while the tab hides or expands it', () => {
    const dock = createDock()
    // hidden by a walkthrough: still pinned
    dock.followTab({ inspector: 'closed', inspectorPinned: true, walkthrough: true })
    expect(dock.state.right).toMatchObject({ mode: 'closed', pinned: true })

    // expanded: the tab cannot tell, the last answer stays
    dock.followTab({ inspector: 'expanded', inspectorPinned: null })
    expect(dock.state.right.pinned).toBe(true)

    dock.followTab({ inspector: 'closed', inspectorPinned: false })
    dock.followTab({ inspector: 'expanded', inspectorPinned: null })
    expect(dock.state.right.pinned).toBe(false)
  })

  it('is the same state when the tab shown changes nothing', () => {
    const dock = createDock()
    const state = dock.state
    dock.followTab({})
    expect(dock.state).toBe(state)
  })
})

describe('dock: the tab shown', () => {
  it('follows its left dock, with another width during a walkthrough', () => {
    const dock = createDock()
    dock.followTab({ leftOpen: true })
    const columns = dock.columns()
    expect(dock.state.left.open).toBe(true)

    dock.followTab({ leftOpen: true, walkthrough: true, inspector: 'closed' })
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

describe('dock: the width of the inspector', () => {
  // the center is measured again, in a shell of another width
  const shellWidth = (dock: ReturnType<typeof createDock>, width: number) =>
    dock.send({ type: 'dock.centerMeasured', insets: dock.state.center, shellWidth: width })

  it('has no widest of its own: as wide as the shell leaves room for the diagram', () => {
    const dock = createDock()
    shellWidth(dock, 1600)
    dock.send({ type: 'dock.resizeRight', width: 900 })
    expect(selectRightWidth(dock.state)).toBe(900)

    // the shell but its padding (8 on each side), the room of the diagram (320) and the gap to it (8)
    dock.send({ type: 'dock.resizeRight', width: 5000 })
    expect(selectRightWidth(dock.state)).toBe(1600 - 16 - 320 - 8)

    // never under its minimum
    dock.send({ type: 'dock.resizeRight', width: 10 })
    expect(selectRightWidth(dock.state)).toBe(RIGHT_WIDTH.min)
  })

  it('yields to a narrower shell and to the left dock, and comes back as it was left', () => {
    const dock = createDock()
    shellWidth(dock, 1600)
    dock.send({ type: 'dock.resizeRight', width: 900 })

    shellWidth(dock, 1000)
    expect(selectRightWidth(dock.state)).toBe(1000 - 16 - 320 - 8)
    dock.followTab({ leftOpen: true })
    expect(selectRightWidth(dock.state)).toBe(1000 - 16 - 320 - 8 - selectLeftWidth(dock.state) - 8)
    // in a shell too narrow for all three it keeps its minimum
    shellWidth(dock, 600)
    expect(selectRightWidth(dock.state)).toBe(RIGHT_WIDTH.min)

    dock.followTab({ leftOpen: false })
    shellWidth(dock, 1600)
    expect(selectRightWidth(dock.state)).toBe(900)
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

  it('keeps whether a walkthrough shows all steps or the current one, whatever tab is shown', () => {
    const dock = createDock()
    expect(dock.state.left.walkthroughSteps).toBe('all')

    dock.followTab({ leftOpen: true, walkthrough: true })
    dock.send({ type: 'dock.showSteps', steps: 'current' })
    dock.followTab({ leftOpen: false })
    dock.followTab({ leftOpen: true, walkthrough: true })
    expect(dock.state.left.walkthroughSteps).toBe('current')

    const state = dock.state
    dock.send({ type: 'dock.showSteps', steps: 'current' })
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

  it('keeps the widths, the left dock and whether the inspector is pinned, not a floating one', () => {
    DockStorage.write({
      ...initialDock,
      left: { open: true, width: 320, walkthroughWidth: 500, walkthroughSteps: 'current', section: 'elements' },
      right: { mode: 'peek', pinned: false, width: 400 },
      search: true,
    })
    expect(DockStorage.read()).toEqual({
      ...initialDock,
      left: { open: true, width: 320, walkthroughWidth: 500, walkthroughSteps: 'current', section: 'elements' },
      right: { mode: 'closed', pinned: false, width: 400 },
    })
  })

  it('keeps the inspector pinned while the tab shown hides or expands it', () => {
    DockStorage.write({ ...initialDock, right: { mode: 'closed', pinned: true, width: 400 } })
    expect(DockStorage.read().right).toEqual({ mode: 'pinned', pinned: true, width: 400 })

    DockStorage.write({ ...initialDock, right: { mode: 'expanded', pinned: true, width: 400 } })
    expect(DockStorage.read().right).toEqual({ mode: 'pinned', pinned: true, width: 400 })
  })

  it('reads a value stored before the modes, and starts over from one it does not know', () => {
    stored.set('likec4.next.dock-shell', JSON.stringify({ version: 1, context: { right: { open: false } } }))
    expect(DockStorage.read().right).toEqual({ mode: 'closed', pinned: false, width: initialDock.right.width })

    // stored before the left dock listed the elements
    stored.set(
      'likec4.next.dock-shell',
      JSON.stringify({ version: 1, context: { left: { open: true, width: 320, walkthroughWidth: 500 } } }),
    )
    expect(DockStorage.read().left).toEqual({
      open: true,
      width: 320,
      walkthroughWidth: 500,
      walkthroughSteps: 'all',
      section: 'views',
    })

    stored.set('likec4.next.dock-shell', '{ not json')
    expect(DockStorage.read()).toBe(initialDock)
  })
})
