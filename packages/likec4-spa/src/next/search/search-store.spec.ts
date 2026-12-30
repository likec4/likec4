import type { LikeC4Model } from '@likec4/core/model'
import { Builder } from '@likec4/core/builder'
import { atom } from 'nanostores'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSearchStore } from './search-store'

const model = Builder
  .specification({
    elements: { system: {}, component: {} },
    tags: { api: {} },
  })
  .model(({ system, component, rel }, _) =>
    _(
      system('shop', 'Shop'),
      component('shop.web', { title: 'Storefront', tags: ['api'] }),
      component('shop.api', { title: 'Shop API', tags: ['api'] }),
      system('billing', 'Billing'),
      rel('shop.web', 'shop.api', 'calls the shop'),
    )
  )
  .views(({ view, $include, $rules }, _) =>
    _(
      view('index', 'Shop landscape', $rules($include('shop'))),
    )
  )
  .toLikeC4Model()

/** How long the store waits before it counts the scopes: longer than its delay */
const PAUSE = 500

/** The browser is free: the store searches for what is asked (without the pause that counts the scopes) */
const free = () => vi.advanceTimersByTime(20)

describe('search store', () => {
  let stop: () => void = () => {}
  const open = () => {
    const store = createSearchStore(atom<LikeC4Model>(model))
    // as the dialog does: it listens to what it shows
    const stops = [store.$groups.listen(() => {}), store.$counts.listen(() => {})]
    stop = () => stops.forEach(s => s())
    return store
  }
  const ids = (store: ReturnType<typeof open>) => store.$groups.get().flatMap(g => g.hits.map(h => h.id))

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    stop()
    vi.useRealTimers()
  })

  it('searches everything in the scope of all, with the counts of every scope at once', () => {
    const store = open()
    store.setText('shop')
    free()
    expect(store.$groups.get().map(g => g.scope)).toEqual(['elements', 'views', 'relationships'])
    expect(store.$counts.get()).toMatchObject({ elements: 3, views: 1, relationships: 1 })
  })

  it('shows what is typed at once, and searches once the browser is free: once for what changed together', () => {
    const store = open()
    const searched = vi.fn<() => void>()
    const unsubscribe = store.$groups.listen(searched)
    store.setText('b')
    store.setText('bi')
    store.setText('billing')
    store.addFilter({ type: 'tag', tag: 'api' })
    store.clearFilters()
    expect(store.$text.get()).toBe('billing')
    expect(store.$searchedText.get()).toBe('')
    expect(searched).not.toHaveBeenCalled()

    free()
    expect(store.$searchedText.get()).toBe('billing')
    expect(ids(store)).toEqual(['billing'])
    expect(searched).toHaveBeenCalledTimes(1)

    // another scope does not wait
    store.setScope('views')
    expect(ids(store)).toEqual([])
    store.setScope('elements')
    expect(ids(store)).toEqual(['billing'])
    unsubscribe()
  })

  it('searches inside a scope, and counts the scopes once the typing pauses', () => {
    const store = open()
    store.setText('shop')
    store.setScope('elements')
    free()
    expect(ids(store)).toEqual(['shop', 'shop.api', 'shop.web'])
    vi.advanceTimersByTime(PAUSE)
    expect(store.$counts.get()).toMatchObject({ elements: 3, views: 1, relationships: 1 })

    store.setText('billing')
    free()
    // the hits are of the new text, the counts are still of the last one
    expect(ids(store)).toEqual(['billing'])
    expect(store.$counts.get()).toMatchObject({ elements: 3, views: 1 })
    vi.advanceTimersByTime(PAUSE)
    expect(store.$counts.get()).toMatchObject({ elements: 1, views: 0, relationships: 0 })
  })

  it('makes the filter typed at the end of the text a picked one', () => {
    const store = open()
    store.setText('shop #ap')
    store.addFilter({ type: 'tag', tag: 'api' })
    expect(store.$text.get()).toBe('shop ')
    expect(store.$filters.get()).toEqual([{ type: 'tag', tag: 'api' }])
    free()
    expect(ids(store)).toEqual(expect.arrayContaining(['shop.web', 'shop.api']))
    expect(ids(store)).not.toContain('shop')

    store.clearFilters()
    free()
    expect(ids(store)).toContain('shop')
  })

  it('picks a filter by its chip, and drops it by the same chip', () => {
    const store = open()
    store.setText('shop')
    store.toggleFilter({ type: 'tag', tag: 'api' })
    expect(store.$filters.get()).toEqual([{ type: 'tag', tag: 'api' }])
    // the words stay
    expect(store.$text.get()).toBe('shop')
    free()
    expect(ids(store)).toEqual(expect.arrayContaining(['shop.web', 'shop.api']))
    expect(ids(store)).not.toContain('shop')

    // another object that says the same filter
    store.toggleFilter({ type: 'tag', tag: 'api' })
    expect(store.$filters.get()).toEqual([])
    free()
    expect(ids(store)).toContain('shop')
  })

  it('takes the filter typed at the end of the text out of it, when its chip is the one picked', () => {
    const store = open()
    store.setText('shop #ap')
    store.toggleFilter({ type: 'kind', kind: 'component' })
    // typed is a tag, picked is a kind: the text stays
    expect(store.$text.get()).toBe('shop #ap')
    store.toggleFilter({ type: 'tag', tag: 'api' })
    expect(store.$text.get()).toBe('shop ')
    expect(store.$filters.get()).toEqual([{ type: 'kind', kind: 'component' }, { type: 'tag', tag: 'api' }])

    // dropped: nothing leaves the text
    store.setText('shop #ap')
    store.toggleFilter({ type: 'tag', tag: 'api' })
    expect(store.$text.get()).toBe('shop #ap')
    expect(store.$filters.get()).toEqual([{ type: 'kind', kind: 'component' }])
  })

  it('drops the picked filters of one type', () => {
    const store = open()
    store.toggleFilter({ type: 'tag', tag: 'api' })
    store.toggleFilter({ type: 'kind', kind: 'component' })
    store.clearFiltersOf('tag')
    expect(store.$filters.get()).toEqual([{ type: 'kind', kind: 'component' }])
    store.clearFiltersOf('metadata')
    expect(store.$filters.get()).toEqual([{ type: 'kind', kind: 'component' }])
  })

  it('starts with what was asked, and forgets everything when reset', () => {
    const store = open()
    store.setScope('views')
    store.ask('#api')
    expect(store.$scope.get()).toBe('all')
    expect(store.$filters.get()).toEqual([{ type: 'tag', tag: 'api' }])
    expect(store.$text.get()).toBe('')

    store.setText('web')
    store.reset()
    expect(store.$text.get()).toBe('')
    expect(store.$filters.get()).toEqual([])
    expect(store.$scope.get()).toBe('all')
  })

  it('keeps the active item, no further than the ends, and starts from the first when what is asked changes', () => {
    const store = open()
    store.setText('shop')
    free()
    const items = store.$items.get().length
    expect(items).toBeGreaterThan(2)
    expect(store.$active.get()).toBe(0)
    store.move(-1)
    expect(store.$active.get()).toBe(0)
    store.move(1)
    store.move(1)
    expect(store.$active.get()).toBe(2)
    store.setActive(items - 1)
    store.move(1)
    expect(store.$active.get()).toBe(items - 1)

    // fewer items: the last of them
    store.setScope('views')
    store.setActive(5)
    expect(store.$active.get()).toBe(store.$items.get().length - 1)

    store.setActive(1)
    store.setText('shop a')
    expect(store.$active.get()).toBe(0)
    store.setText('nothing has this')
    free()
    expect(store.$active.get()).toBe(-1)
  })

  it('does not tell of the same filters or the same groups again', () => {
    const store = open()
    store.setText('shop')
    store.addFilter({ type: 'tag', tag: 'api' })
    free()
    const filters = vi.fn<() => void>()
    const groups = vi.fn<() => void>()
    const stops = [store.$filters.listen(filters), store.$groups.listen(groups)]
    // a filter that is not picked: the same filters
    store.removeFilter({ type: 'tag', tag: 'api' })
    expect(filters).not.toHaveBeenCalled()
    // another text with the same words: another search, the same hits
    store.setText('shop ')
    vi.advanceTimersByTime(PAUSE)
    expect(groups).not.toHaveBeenCalled()
    stops.forEach(s => s())
  })
})
