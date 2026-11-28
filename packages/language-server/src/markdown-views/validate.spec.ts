import type { MarkdownViewResolver } from './types'
import { describe, expect, it } from 'vitest'
import { diagnostics as render, md } from './__test__/helpers'
import { parseMarkdownView, validateMarkdownView } from './index'

const elements = ['shop', 'shop.api', 'shop.web', 'shop.db', 'customer']
const views: Record<string, 'element' | 'dynamic' | 'deployment'> = {
  index: 'element',
  'create-order': 'dynamic',
  prod: 'deployment',
}

const resolver: MarkdownViewResolver = {
  hasElement: fqn => elements.includes(fqn),
  isAncestor: (ancestor, descendant) => descendant.startsWith(ancestor + '.'),
  hasRelationshipKind: kind => kind === 'async',
  hasColor: color => color === 'red' || color === 'brand',
  viewType: id => views[id] ?? null,
}

function validate(text: string, uri = 'file:///views/checkout.c4.md') {
  const doc = parseMarkdownView(text, uri)
  return {
    syntax: render(doc, text),
    semantic: render({ diagnostics: validateMarkdownView(doc, resolver) }, text),
  }
}

describe('validateMarkdownView', () => {
  it('valid document has no diagnostics', () => {
    const result = validate(md(
      '# Checkout [[shop]]',
      'See [[view:index]]',
      '## [[customer]] -> [[shop.web]]: Opens',
      '```yaml',
      'kind: async',
      'color: brand',
      'navigateTo: create-order',
      '```',
      'Calls [[shop.api]], see [[view:prod]]',
      '## [[shop.api]] -> [[shop.api]]: self',
      '## [[shop.web]] <- [[shop.api]]',
    ))
    expect(result).toEqual({ syntax: [], semantic: [] })
  })

  it('unknown step endpoints are errors', () => {
    expect(validate('## [[shop.nope]] <- [[nope]]').semantic).toEqual([
      { severity: 'error', code: 'unknown-element', message: `Element 'shop.nope' not found`, text: 'shop.nope' },
      { severity: 'error', code: 'unknown-element', message: `Element 'nope' not found`, text: 'nope' },
    ])
  })

  it('step between parent and child is an error', () => {
    expect(validate(md('## [[shop]] -> [[shop.api]]', '## [[shop.db]] <- [[shop]]: back')).semantic).toEqual([
      {
        severity: 'error',
        code: 'invalid-parent-child',
        message: 'Invalid parent-child relationship',
        text: '## [[shop]] -> [[shop.api]]',
      },
      {
        severity: 'error',
        code: 'invalid-parent-child',
        message: 'Invalid parent-child relationship',
        text: '## [[shop.db]] <- [[shop]]: back',
      },
    ])
  })

  it('unresolved refs in prose are warnings', () => {
    const result = validate(md(
      'Before [[gone.one]]',
      '# Title [[gone.title]]',
      'Description [[gone.desc]] [[view:gone]]',
      '## [[shop]] -> [[customer]]: about [[gone.heading]]',
      '```yaml',
      'description: "[[gone.props]]"',
      '```',
      'Notes [[gone.notes]]',
      '---',
      'opt:',
      '---',
      'Prose [[gone.prose]]',
      '## [[shop]] -> [[customer]]',
      '---',
      'end: opt',
      '---',
    ))
    expect(result.syntax).toEqual([])
    expect(result.semantic).toEqual([
      ['gone.one', 'Element'],
      ['gone.title', 'Element'],
      ['gone.desc', 'Element'],
      ['gone', 'View'],
      ['gone.heading', 'Element'],
      ['gone.props', 'Element'],
      ['gone.notes', 'Element'],
      ['gone.prose', 'Element'],
    ].map(([text, type]) => ({
      severity: 'warning',
      code: 'unresolved-ref',
      message: `${type} '${text}' not found`,
      text,
    })))
  })

  it('unknown kind and color are errors at the property value', () => {
    expect(
      validate(md(
        '## [[shop]] -> [[customer]]',
        '```yaml',
        'kind: sync',
        'color: \'blue\'',
        '```',
      )).semantic,
    ).toEqual([
      { severity: 'error', code: 'unknown-kind', message: `Unknown relationship kind 'sync'`, text: 'sync' },
      { severity: 'error', code: 'unknown-color', message: `Unknown color 'blue'`, text: 'blue' },
    ])
  })

  it('kind and color inside blocks', () => {
    expect(
      validate(md(
        '# T',
        '---',
        'alt:',
        'when:',
        '---',
        '## [[shop]] -> [[customer]]',
        '```yaml',
        'kind: sync',
        '```',
        '---',
        'end: alt',
        '---',
      )).semantic,
    ).toEqual([
      expect.objectContaining({ code: 'unknown-kind', text: 'sync' }),
    ])
  })

  it('navigateTo must be an existing dynamic view', () => {
    const navigateTo = (target: string) =>
      validate(md('## [[shop]] -> [[customer]]', '```yaml', `navigateTo: ${target}`, '```')).semantic
    expect(navigateTo('create-order')).toEqual([])
    // own view
    expect(navigateTo('checkout')).toEqual([])
    expect(navigateTo('missing')).toEqual([
      { severity: 'error', code: 'invalid-navigate-to', message: `View 'missing' not found`, text: 'missing' },
    ])
    expect(navigateTo('index')).toEqual([
      {
        severity: 'error',
        code: 'invalid-navigate-to',
        message: `navigateTo must reference a dynamic view, 'index' is element view`,
        text: 'index',
      },
    ])
  })

  it('view id conflict is reported at the id', () => {
    expect(validate(md('---', 'id: index', '---', '# Title')).semantic).toEqual([
      { severity: 'error', code: 'view-id-conflict', message: 'Duplicate view id "index"', text: 'index' },
    ])
    expect(validate('# Title', 'file:///views/create-order.c4.md').semantic).toEqual([
      { severity: 'error', code: 'view-id-conflict', message: 'Duplicate view id "create-order"', text: '# Title' },
    ])
    expect(validate('text', 'file:///views/prod.c4.md').semantic).toEqual([
      { severity: 'error', code: 'view-id-conflict', message: 'Duplicate view id "prod"', text: 'text' },
    ])
  })

  it('works without a view (invalid id)', () => {
    const result = validate(md('# T', '## [[nope]] -> [[shop]]'), 'file:///1.c4.md')
    expect(result.syntax).toMatchObject([{ code: 'invalid-view-id' }])
    expect(result.semantic).toMatchObject([{ code: 'unknown-element', text: 'nope' }])
  })

  it('falls back to the heading range for documents not created by the parser', () => {
    const text = md('## [[shop]] -> [[customer]]', '```yaml', 'kind: sync', '```')
    const doc = { ...parseMarkdownView(text, 'file:///v.c4.md') }
    expect(render({ diagnostics: validateMarkdownView(doc, resolver) }, text)).toEqual([
      expect.objectContaining({ code: 'unknown-kind', text: '## [[shop]] -> [[customer]]' }),
    ])
  })
})
