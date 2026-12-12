import type { NavColumn, NavColumns } from './views-browser-nav'
import { describe, expect, it } from 'vitest'
import { entryPosition, followPath, isNavKey, isTypingKey, navigate, tabbablePosition } from './views-browser-nav'

const folder = (path: string) => ({ folder: path })
const view = { folder: null }

/**
 * Root: folders `a`, `b` and two views; `a`: folder `a/c` and a view; `a/c`: folder `a/c/d`; `a/c/d`: two views
 */
const root: NavColumn = { path: '', rows: [folder('a'), folder('b'), view, view] }
const a: NavColumn = { path: 'a', rows: [folder('a/c'), view] }
const ac: NavColumn = { path: 'a/c', rows: [view, folder('a/c/d')] }
const acd: NavColumn = { path: 'a/c/d', rows: [view, view] }

const nav = (...columns: NavColumn[]): NavColumns => ({ columns, visible: 3, follow: true })

describe('views browser navigation', () => {
  describe('up and down', () => {
    it('moves through the rows of a column, a folder shows in the next column', () => {
      // onto a view: the columns after the root close
      expect(navigate(nav(root, a), { column: 0, row: 1 }, 'ArrowDown')).toEqual({
        type: 'focus',
        position: { column: 0, row: 2 },
        openPath: '',
      })
      // onto a folder: it opens
      expect(navigate(nav(root), { column: 0, row: 2 }, 'ArrowUp')).toEqual({
        type: 'focus',
        position: { column: 0, row: 1 },
        openPath: 'b',
      })
      // in a deeper column, the columns before stay
      expect(navigate(nav(root, a, ac), { column: 1, row: 1 }, 'ArrowUp')).toEqual({
        type: 'focus',
        position: { column: 1, row: 0 },
        openPath: 'a/c',
      })
    })

    it('stays on the last row', () => {
      expect(navigate(nav(root), { column: 0, row: 3 }, 'ArrowDown')).toEqual({ type: 'stay' })
    })

    it('goes back to the search field from the first row', () => {
      expect(navigate(nav(root, a), { column: 1, row: 0 }, 'ArrowUp')).toEqual({ type: 'field' })
    })

    it('jumps to the ends with Home and End', () => {
      expect(navigate(nav(root), { column: 0, row: 2 }, 'Home')).toEqual({
        type: 'focus',
        position: { column: 0, row: 0 },
        openPath: 'a',
      })
      expect(navigate(nav(root), { column: 0, row: 1 }, 'End')).toEqual({
        type: 'focus',
        position: { column: 0, row: 3 },
        openPath: '',
      })
      expect(navigate(nav(root), { column: 0, row: 3 }, 'End')).toEqual({ type: 'stay' })
    })
  })

  describe('right and enter', () => {
    it('open a folder and focus its first row', () => {
      const expected = { type: 'focus', position: { column: 1, row: 0 }, openPath: 'b' }
      expect(navigate(nav(root, a), { column: 0, row: 1 }, 'ArrowRight')).toEqual(expected)
      expect(navigate(nav(root, a), { column: 0, row: 1 }, 'Enter')).toEqual(expected)
    })

    it('open the folder that is already open', () => {
      expect(navigate(nav(root, a, ac), { column: 0, row: 0 }, 'ArrowRight')).toEqual({
        type: 'focus',
        position: { column: 1, row: 0 },
        openPath: 'a/c',
      })
    })

    it('into the folder shown already: its first row shows what it holds', () => {
      // a/c is shown next to a/c's folder row; its first row is a view: a/c stays the last column
      expect(navigate(nav(root, a, ac), { column: 1, row: 0 }, 'ArrowRight')).toEqual({
        type: 'focus',
        position: { column: 2, row: 0 },
        openPath: 'a/c',
      })
      // a is shown next to its folder row; its first row is the folder a/c: it opens
      expect(navigate(nav(root, a), { column: 0, row: 0 }, 'ArrowRight')).toEqual({
        type: 'focus',
        position: { column: 1, row: 0 },
        openPath: 'a/c',
      })
    })

    it('Right does nothing on a view, Enter opens it', () => {
      expect(navigate(nav(root), { column: 0, row: 2 }, 'ArrowRight')).toEqual({ type: 'stay' })
      expect(navigate(nav(root), { column: 0, row: 2 }, 'Enter')).toEqual({ type: 'activate' })
    })
  })

  describe('left', () => {
    it('goes to the open folder in the column before, the column it came from stays the last', () => {
      expect(navigate(nav(root, a, ac), { column: 2, row: 1 }, 'ArrowLeft')).toEqual({
        type: 'focus',
        position: { column: 1, row: 0 },
        openPath: 'a/c',
      })
      expect(navigate(nav(root, a, ac), { column: 1, row: 1 }, 'ArrowLeft')).toEqual({
        type: 'focus',
        position: { column: 0, row: 0 },
        openPath: 'a',
      })
    })

    it('does nothing in the first column', () => {
      expect(navigate(nav(root, a), { column: 0, row: 1 }, 'ArrowLeft')).toEqual({ type: 'stay' })
    })

    it('shows a column hidden behind the folder path again', () => {
      // root is hidden: a, a/c and a/c/d are shown
      expect(navigate(nav(root, a, ac, acd), { column: 1, row: 1 }, 'ArrowLeft')).toEqual({
        type: 'focus',
        position: { column: 0, row: 0 },
        openPath: 'a',
      })
    })
  })

  describe('search results', () => {
    const results: NavColumns = { columns: [{ path: '', rows: [view, view, view] }], visible: 1, follow: false }

    it('move through the results', () => {
      expect(navigate(results, { column: 0, row: 0 }, 'ArrowDown')).toEqual({
        type: 'focus',
        position: { column: 0, row: 1 },
      })
      expect(navigate(results, { column: 0, row: 0 }, 'ArrowUp')).toEqual({ type: 'field' })
      expect(navigate(results, { column: 0, row: 1 }, 'ArrowLeft')).toEqual({ type: 'stay' })
      expect(navigate(results, { column: 0, row: 1 }, 'ArrowRight')).toEqual({ type: 'stay' })
      expect(navigate(results, { column: 0, row: 1 }, 'Enter')).toEqual({ type: 'activate' })
    })
  })

  describe('follow the focus', () => {
    it('a folder row shows the folder, a view row the folder of its column', () => {
      expect(followPath(nav(root, a), { column: 0, row: 1 })).toBe('b')
      expect(followPath(nav(root, a), { column: 1, row: 1 })).toBe('a')
      expect(followPath(nav(root, a), { column: 2, row: 0 })).toBeUndefined()
    })

    it('search results do not follow', () => {
      const results: NavColumns = { columns: [{ path: '', rows: [view] }], visible: 1, follow: false }
      expect(followPath(results, { column: 0, row: 0 })).toBeUndefined()
    })
  })

  describe('entry and tab', () => {
    it('enter the list at the first row of the deepest column', () => {
      expect(entryPosition(nav(root, a, ac))).toEqual({ column: 2, row: 0 })
      expect(entryPosition(nav({ path: '', rows: [] }))).toBeNull()
      expect(entryPosition(nav())).toBeNull()
    })

    it('Tab returns to the row focused last while it is shown', () => {
      expect(tabbablePosition(nav(root, a), { column: 0, row: 3 })).toEqual({ column: 0, row: 3 })
      // hidden behind the folder path
      expect(tabbablePosition(nav(root, a, ac, acd), { column: 0, row: 3 })).toEqual({ column: 3, row: 0 })
      // gone
      expect(tabbablePosition(nav(root), { column: 1, row: 0 })).toEqual({ column: 0, row: 0 })
      expect(tabbablePosition(nav(root, a), null)).toEqual({ column: 1, row: 0 })
    })
  })

  it('tells navigation and typing keys', () => {
    expect(isNavKey('ArrowDown')).toBe(true)
    expect(isNavKey('Tab')).toBe(false)
    const key = (key: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {}) => ({
      key,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      ...mods,
    })
    expect(isTypingKey(key('a'))).toBe(true)
    expect(isTypingKey(key(' '))).toBe(true)
    expect(isTypingKey(key('ё'))).toBe(true)
    expect(isTypingKey(key('Backspace'))).toBe(true)
    expect(isTypingKey(key('a', { metaKey: true }))).toBe(false)
    expect(isTypingKey(key('ArrowDown'))).toBe(false)
    expect(isTypingKey(key('Escape'))).toBe(false)
  })
})
