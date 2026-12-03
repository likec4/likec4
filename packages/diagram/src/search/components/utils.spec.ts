import { Builder } from '@likec4/core/builder'
import { describe, expect, it, vi } from 'vitest'
import { createViewSearch, limitSearchResults, moveFocusToSearchInput, viewTitleWithFolder } from './utils'

// Diagram tests run without a DOM, so use minimal stand-ins for the input and its root node
function setup(value: string) {
  const root = {
    activeElement: null as object | null,
    querySelector: vi.fn<(selector: string) => object>(() => input),
  }
  const input = {
    value,
    focus: vi.fn<() => void>(),
    setSelectionRange: vi.fn<(start: number, end: number) => void>(),
    getRootNode: () => root,
  }
  const button = {
    getRootNode: () => root,
  }
  return { root, input, button }
}

function asElement(fake: object): HTMLElement {
  return fake as HTMLElement
}

describe('moveFocusToSearchInput', () => {
  it('focuses the search input and moves the caret to the end', () => {
    const { root, input, button } = setup('abcdef')
    root.activeElement = button

    moveFocusToSearchInput(asElement(button))

    expect(root.querySelector).toHaveBeenCalledWith('[data-likec4-search-input]')
    expect(input.focus).toHaveBeenCalledOnce()
    expect(input.setSelectionRange).toHaveBeenCalledWith(6, 6)
  })

  it('keeps the caret and selection when the search input is already focused', () => {
    const { root, input } = setup('abcdef')
    root.activeElement = input

    moveFocusToSearchInput(asElement(input))

    expect(input.focus).not.toHaveBeenCalled()
    expect(input.setSelectionRange).not.toHaveBeenCalled()
  })
})

describe('limitSearchResults', () => {
  it('keeps all results when they fit within the limit', () => {
    const items = ['one', 'two']

    const result = limitSearchResults(items)

    expect(result.shown).toBe(items)
    expect(result.remaining).toBe(0)
  })

  it('limits large result sets and reports how many were omitted', () => {
    const items = Array.from({ length: 105 }, (_, index) => index)

    const result = limitSearchResults(items)

    expect(result.shown).toEqual(items.slice(0, 100))
    expect(result.remaining).toBe(5)
  })
})

describe('viewTitleWithFolder', () => {
  const model = Builder
    .specification({
      elements: {
        el: {},
      },
    })
    .model(({ el }, _) => _(el('cloud')))
    .views(({ view }, _) =>
      _(
        view('index'),
        view('soll', 'Systemlandscape / Target'),
        view('nested', 'One / Two / Nested view'),
      )
    )
    .toLikeC4Model()

  it('returns the title of a view at the root as is', () => {
    expect(viewTitleWithFolder(model.view('index'))).toBe(model.view('index').titleOrUntitled)
  })

  it('prefixes the title with the folder path', () => {
    expect(model.view('soll').titleOrUntitled).toBe('Target')
    expect(viewTitleWithFolder(model.view('soll'))).toBe('Systemlandscape / Target')
    expect(viewTitleWithFolder(model.view('nested'))).toBe('One / Two / Nested view')
  })

  it('finds views by the name of their folder', () => {
    const search = createViewSearch([...model.views()])
    const ids = (text: string) => search(text).map(view => view.id)
    expect(ids('systemlandscape')).toEqual(['soll'])
    expect(ids('one / two')).toEqual(['nested'])
  })
})
