import { type ProjectId, ViewId } from '@likec4/core/types'
import { cleanStores } from 'nanostores'
import { describe, expect, test, vi } from 'vitest'
import { type RecentView, $recentViews, pushRecent, pushRecentView } from './recent'

const KEY = 'likec4:next:recent'

const recent = (viewId: string): RecentView => ({
  projectId: 'p' as ProjectId,
  viewId: ViewId(viewId),
  title: viewId,
  viewType: 'element',
})
const ids = (views: ReadonlyArray<RecentView>) => views.map(v => v.viewId)

/**
 * The cleanup of a fixture runs also when the test fails
 */
const it = test
  .extend('storage', ({}, { onCleanup }) => {
    const items = new Map<string, string>()
    const events = new EventTarget()
    const setItem = vi.fn((key: string, value: string) => {
      items.set(key, value)
    })
    // the store unmounts with a delay
    vi.useFakeTimers()
    vi.stubGlobal('localStorage', { getItem: (key: string) => items.get(key) ?? null, setItem })
    vi.stubGlobal('window', events)
    onCleanup(() => {
      cleanStores($recentViews)
      vi.unstubAllGlobals()
      vi.useRealTimers()
    })

    const save = (...views: string[]) => {
      items.set(KEY, JSON.stringify({ version: 1, views: views.map(recent) }))
    }
    return {
      items,
      setItem,
      save,
      saved: () => ids(JSON.parse(items.get(KEY)!).views),
      saveInAnotherTab: (...views: string[]) => {
        save(...views)
        events.dispatchEvent(Object.assign(new Event('storage'), { key: KEY }))
      },
    }
  })
  // depends on the storage, which the store reads when it gets a listener
  .extend('listener', ({ storage: _ }, { onCleanup }) => {
    const listener = vi.fn()
    onCleanup($recentViews.listen(listener))
    return listener
  })

describe('pushRecent', () => {
  test('moves a view first, once, and keeps ten', () => {
    let views = ['a', 'b', 'c'].map(recent)
    views = pushRecent(views, recent('b'))
    expect(ids(views)).toEqual(['b', 'a', 'c'])
    for (const id of ['d', 'e', 'f', 'g', 'h', 'i', 'j', 'k']) {
      views = pushRecent(views, recent(id))
    }
    expect(ids(views)).toEqual(['k', 'j', 'i', 'h', 'g', 'f', 'e', 'd', 'b', 'a'])
  })
})

describe('$recentViews', () => {
  it('reads the storage on the first use, and does not write it back', ({ storage }) => {
    storage.save('a', 'b')
    expect(ids($recentViews.get())).toEqual(['a', 'b'])
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('writes the storage when a view is pushed', ({ storage }) => {
    storage.save('a', 'b')
    pushRecentView(recent('c'))
    expect(ids($recentViews.get())).toEqual(['c', 'a', 'b'])
    expect(storage.saved()).toEqual(['c', 'a', 'b'])
  })

  it('leaves alone what it cannot read', ({ storage }) => {
    storage.items.set(KEY, '{"version":2}')
    expect($recentViews.get()).toEqual([])
    expect(storage.items.get(KEY)).toBe('{"version":2}')
  })

  it('follows another browser tab', ({ storage, listener }) => {
    storage.saveInAnotherTab('b', 'a')
    expect(ids($recentViews.get())).toEqual(['b', 'a'])
    expect(listener).toHaveBeenCalledOnce()
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('keeps the views in memory when the storage is full', ({ storage }) => {
    storage.setItem.mockImplementationOnce(() => {
      throw new Error('QuotaExceededError')
    })
    pushRecentView(recent('a'))
    expect(ids($recentViews.get())).toEqual(['a'])
  })
})
