import type { SavedTab } from './tab.state'
import { type ProjectId, ViewId } from '@likec4/core/types'
import { cleanStores } from 'nanostores'
import { describe, expect, test, vi } from 'vitest'
import { $savedTabs, saveTabs } from './saved-tabs'

const KEY = 'likec4:next:tabs'

const tab = (id: string): SavedTab => ({
  id,
  projectId: 'p' as ProjectId,
  viewId: ViewId('index'),
  title: id,
  viewType: 'element',
  leftOpen: false,
  diagram: {
    viewport: { x: 0, y: 0, zoom: 1 },
    viewportChangedManually: false,
    dynamicViewVariant: 'diagram',
    walkthroughStepId: null,
    focusedNode: null,
    collapsedFlows: [],
  },
  inspector: { type: 'view' },
  relationships: null,
  relationshipDetails: null,
  expandedElement: null,
  doc: null,
})
const ids = (tabs: ReadonlyArray<SavedTab>) => tabs.map(t => t.id)

/**
 * The cleanup of a fixture runs also when the test fails
 */
const it = test.extend('storage', ({}, { onCleanup }) => {
  const items = new Map<string, string>()
  // the store unmounts with a delay
  vi.useFakeTimers()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value)
    },
  })
  onCleanup(() => {
    cleanStores($savedTabs)
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  return {
    items,
    save: (...tabs: string[]) => {
      items.set(KEY, JSON.stringify({ version: 1, tabs: tabs.map(tab) }))
    },
    saved: () => ids(JSON.parse(items.get(KEY)!).tabs),
  }
})

describe('$savedTabs', () => {
  it('reads the storage on the first use', ({ storage }) => {
    storage.save('a', 'b')
    expect(ids($savedTabs.get())).toEqual(['a', 'b'])
  })

  it('reads what a tab was expanded on: an element, if it was saved before it could be anything else', ({ storage }) => {
    const backend = { fqn: 'cloud.backend', title: 'Backend' }
    const node = { type: 'deploymentNode', fqn: 'prod.eu', title: 'EU' }
    storage.items.set(
      KEY,
      JSON.stringify({
        version: 1,
        tabs: [{ ...tab('a'), expandedElement: backend }, { ...tab('b'), expandedElement: node }, tab('c')],
      }),
    )
    expect($savedTabs.get().map(t => t.expandedElement)).toEqual([{ type: 'element', ...backend }, node, null])
  })

  it('follows the shell that saves its tabs after the page is shown', ({ storage, onTestFinished }) => {
    storage.save('a')
    const listener = vi.fn()
    onTestFinished($savedTabs.subscribe(listener))
    expect(ids(listener.mock.lastCall![0])).toEqual(['a'])

    saveTabs(['a', 'b', 'c'].map(tab))
    expect(ids(listener.mock.lastCall![0])).toEqual(['a', 'b', 'c'])
    expect(storage.saved()).toEqual(['a', 'b', 'c'])
  })
})
