import { describe, expect, it } from 'vitest'
import { DEFAULT_OPTIONS, isLikeC4Fence, parseFenceOptions, parseViewId } from './fence.ts'

describe('isLikeC4Fence', () => {
  it.each([
    ['likec4-view', undefined, true],
    ['  likec4-view browser=false ', undefined, true],
    ['likec4-view\tdynamic-variant=sequence', '````', true],
    ['likec4-view', '~~~', false],
    ['likec4-view2', undefined, false],
    ['likec4', undefined, false],
    ['mermaid', undefined, false],
  ])('matches %j (markup=%j) -> %s', (info, markup, expected) => {
    expect(isLikeC4Fence(info, markup)).toBe(expected)
  })
})

describe('parseFenceOptions', () => {
  it('returns default options when none are provided', () => {
    expect(parseFenceOptions('likec4-view')).toEqual(DEFAULT_OPTIONS)
    expect(parseFenceOptions('likec4-view', 'dark')).toEqual({ ...DEFAULT_OPTIONS, scheme: 'dark' })
  })

  it.each([
    [
      'likec4-view project=shop browser=false dynamic-variant=sequence color-scheme=dark project=other',
      { browser: false, variant: 'sequence', project: 'shop', scheme: 'dark' },
    ],
    [
      'likec4-view project=shop- browser=false',
      { browser: false, variant: undefined, project: 'shop-', scheme: 'auto' },
    ],
    [
      'likec4-view project=shop_',
      { browser: true, variant: undefined, project: 'shop_', scheme: 'auto' },
    ],
    [
      'likec4-view project=123shop',
      { browser: true, variant: undefined, project: '123shop', scheme: 'auto' },
    ],
    [
      'likec4-view project=_core',
      { browser: true, variant: undefined, project: '_core', scheme: 'auto' },
    ],
    [
      'likec4-view browser=TRUE dynamic-variant=seq color-scheme=sepia unknown=1',
      DEFAULT_OPTIONS,
    ],
    [
      'likec4-view no-browser=false browser=false-invalid project=shop-browser=false my-color-scheme=dark color-scheme=dark-mode x-dynamic-variant=sequence dynamic-variant=sequence-v2',
      { browser: true, variant: undefined, project: 'shop-browser=false', scheme: 'auto' },
    ],
    [
      'likec4-view my-project=shop project=shop project=other',
      { browser: true, variant: undefined, project: 'shop', scheme: 'auto' },
    ],
    [
      'likec4-view browser=TRUE browser=false browser=true color-scheme=sepia color-scheme=dark color-scheme=light dynamic-variant=seq dynamic-variant=sequence dynamic-variant=diagram',
      { browser: false, variant: 'sequence', project: undefined, scheme: 'dark' },
    ],
  ])('parses %s', (info, expected) => {
    expect(parseFenceOptions(info)).toEqual(expected)
  })
})

describe('parseViewId', () => {
  it.each([
    ['  landscape  \n', 'landscape'],
    ['index\r\n', 'index'],
    ['_index\n', '_index'],
  ])('extracts trimmed view id from %j', (content, viewId) => {
    expect(parseViewId(content)).toEqual({ ok: true, viewId })
  })

  it.each(['\n', '   ', 'index\nsecond\n'])('rejects invalid view id %j', (content) => {
    expect(parseViewId(content).ok).toBe(false)
  })
})
