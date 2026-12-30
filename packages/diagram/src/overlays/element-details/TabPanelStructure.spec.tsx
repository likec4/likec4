import { Builder } from '@likec4/core/builder'
import { MantineProvider } from '@mantine/core'
import { type ComponentProps, type ReactNode, isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { elementStructure, revealOffset } from './structure'
import { TabPanelStructure } from './TabPanelStructure'

const { send, rows } = vi.hoisted(() => {
  // With `--no-isolate` another spec may have loaded the component already, without the mocks below
  vi.resetModules()
  return {
    send: vi.fn<(event: { type: string; subject: unknown }) => void>(),
    rows: [] as Array<{ title: string; onClick: (() => void) | undefined }>,
  }
})

vi.mock('../../hooks/useDiagram', () => ({
  useDiagram: () => ({ overlays: () => ({ send }) }),
}))
vi.mock('./actorContext', () => ({
  useElementDetailsActorRef: () => ({ id: 'details' }),
}))
// Records each row with its click handler, there is no DOM to click in
vi.mock('@mantine/core', async importOriginal => {
  const mantine = await importOriginal<typeof import('@mantine/core')>()
  return {
    ...mantine,
    UnstyledButton: ({
      onClick,
      children,
      component,
      ...props
    }: Omit<ComponentProps<'button'>, 'onClick'> & { onClick?: () => void; component?: string }) => {
      rows.push({ title: textOf(children), onClick })
      return (
        <button {...props} data-component={component} {...onClick && { 'data-clickable': 'true' }}>
          {children}
        </button>
      )
    },
  }
})

function textOf(node: ReactNode): string {
  switch (true) {
    case typeof node === 'string' || typeof node === 'number':
      return String(node)
    case Array.isArray(node):
      return node.map(textOf).join('')
    case isValidElement<{ children?: ReactNode }>(node):
      return textOf(node.props.children)
    default:
      return ''
  }
}

const model = Builder
  .specification({
    elements: ['system', 'container', 'component'],
    deployments: ['environment', 'vm'],
  })
  .model(({ system, container, component }, _) =>
    _(
      system('shop', 'Shop').with(
        container('web', 'Web app'),
        container('api', { title: 'API', technology: 'Go' }).with(
          component('orders', 'Orders'),
          component('payments', 'Payments'),
        ),
      ),
      system('crowded', 'Crowded').with(
        component('a', 'A'),
        component('b', 'B'),
        component('c', 'C'),
        component('d', 'D'),
        component('e', 'E'),
        component('f', 'F'),
        component('g', 'G'),
      ),
    )
  )
  .deployment(({ environment, vm, instanceOf }, _) =>
    _(
      environment('prod').with(
        vm('vm1').with(
          instanceOf('shop.api'),
        ),
      ),
    )
  )
  .toLikeC4Model()

const ids = (elements: ReadonlyArray<{ id: string }>) => elements.map(e => e.id)

describe('elementStructure', () => {
  it('lists ancestors closest first, siblings and children', () => {
    const structure = elementStructure(model.element('shop.api'))

    expect(ids(structure.ancestors)).toEqual(['shop'])
    expect(ids(structure.siblings)).toEqual(['shop.web', 'shop.api'])
    expect(structure.hiddenSiblings).toBe(0)
    expect(ids(structure.children)).toEqual(['shop.api.orders', 'shop.api.payments'])
  })

  it('walks the ancestors up to the root', () => {
    expect(ids(elementStructure(model.element('shop.api.orders')).ancestors)).toEqual(['shop.api', 'shop'])
  })

  it('lists only the element of a top-level element', () => {
    const structure = elementStructure(model.element('shop'))

    expect(structure.ancestors).toEqual([])
    expect(ids(structure.siblings)).toEqual(['shop'])
    expect(structure.hiddenSiblings).toBe(0)
  })

  it('counts the siblings instead of listing them when the parent has many children', () => {
    const structure = elementStructure(model.element('crowded.c'))

    expect(ids(structure.siblings)).toEqual(['crowded.c'])
    expect(structure.hiddenSiblings).toBe(6)
  })

  it('works on deployment nodes and instances', () => {
    expect(ids(elementStructure(model.deployment.node('prod.vm1')).children)).toEqual(['prod.vm1.api'])

    const instance = elementStructure(model.deployment.instance('prod.vm1.api'))
    expect(ids(instance.ancestors)).toEqual(['prod.vm1', 'prod'])
    expect(instance.children).toEqual([])
  })
})

describe('revealOffset', () => {
  it('keeps the structure at the top when the row fits', () => {
    expect(revealOffset(120, 300)).toBe(0)
    expect(revealOffset(300, 300)).toBe(0)
  })

  it('scrolls just enough to show a row that ends below the viewport', () => {
    expect(revealOffset(420, 300)).toBe(120)
    expect(revealOffset(300.4, 300)).toBe(1)
  })
})

describe('TabPanelStructure', () => {
  beforeEach(() => {
    send.mockClear()
    rows.length = 0
  })

  const render = (element: Parameters<typeof TabPanelStructure>[0]['element']) =>
    renderToStaticMarkup(
      <MantineProvider>
        <TabPanelStructure element={element} />
      </MantineProvider>,
    )

  const clickRow = (title: string) => {
    const row = rows.find(r => r.title.startsWith(title))
    expect(row?.onClick, `row ${title} is clickable`).toBeDefined()
    row!.onClick!()
  }

  it('shows the element between its ancestors, dimmed siblings and children', () => {
    const html = render(model.element('shop.api'))

    expect(rows.map(r => r.title)).toEqual([
      'Shopsystem2 nested',
      'Web appcontainer',
      'APIcontainer · Go2 nested',
      'Orderscomponent',
      'Paymentscomponent',
    ])
    expect(html).toMatch(/data-role="ancestor"[^>]*data-clickable/)
    expect(html).toMatch(/data-role="sibling"[^>]*data-clickable/)
    expect(html).toMatch(/data-role="current"[^>]*aria-current="true"[^>]*data-component="div"/)
    // Out of the Tab order, but it can take the focus after navigating
    expect(html).toMatch(/data-role="current"[^>]*tabindex="-1"/)
    expect(html).not.toMatch(/data-role="current"[^>]*data-clickable/)
    expect(html).toMatch(/data-role="child"[^>]*data-clickable/)
  })

  it('says when the element has no nested elements', () => {
    expect(render(model.element('shop.web'))).toContain('No nested elements')
  })

  it('links to the parent when the siblings are not listed', () => {
    render(model.element('crowded.c'))

    expect(rows.map(r => r.title)).toEqual(['Crowdedsystem7 nested', 'Ccomponent', '6 more in Crowded'])
    clickRow('6 more in Crowded')
    expect(send).toHaveBeenCalledWith({
      type: 'change.elementDetails',
      actorId: 'details',
      subject: { type: 'element', element: 'crowded' },
    })
  })

  it('opens an ancestor or a child in the same card', () => {
    render(model.element('shop.api'))

    clickRow('Shop')
    clickRow('Orders')
    expect(send.mock.calls.map(([event]) => event)).toEqual([
      { type: 'change.elementDetails', actorId: 'details', subject: { type: 'element', element: 'shop' } },
      { type: 'change.elementDetails', actorId: 'details', subject: { type: 'element', element: 'shop.api.orders' } },
    ])
  })

  it('opens deployment nodes and instances as deployment details', () => {
    render(model.deployment.node('prod.vm1'))

    clickRow('prod')
    clickRow('API')
    expect(send.mock.calls.map(([event]) => event.subject)).toEqual([
      { type: 'deployment', deployment: 'prod' },
      { type: 'deployment', deployment: 'prod.vm1.api' },
    ])
  })
})
