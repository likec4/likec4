import type { DiagramNode, LayoutedElementView } from '@likec4/core'
import type { ReactNode } from 'react'
import type { BaseNode, BaseNodeProps } from '../base/types'
import { Builder } from '@likec4/core/builder'
import { scalar } from '@likec4/core/types'
import { MantineProvider } from '@mantine/core'
import { type Node, ReactFlowProvider } from '@xyflow/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { createActor } from 'xstate'
import { type RequiredData, CompoundNodeContainer } from '../base-primitives/compound/CompoundNodeContainer'
import { CompoundTitle } from '../base-primitives/compound/CompoundTitle'
import { type StickyHeaders, StickyHeadersContext } from '../base/StickyHeadersContext'
import { DiagramFeatures } from '../context/DiagramFeatures'
import { LikeC4Diagram } from '../LikeC4Diagram'
import { LikeC4ModelProvider } from '../LikeC4ModelProvider'
import { relationshipDetailsLogic } from '../overlays/relationship-details/actor'
import { RelationshipDetails } from '../overlays/relationship-details/RelationshipDetails'
import { relationshipsBrowserLogic } from '../overlays/relationships-browser/actor'
import { RelationshipsBrowser } from '../overlays/relationships-browser/RelationshipsBrowser'

vi.hoisted(() => {
  // With `--no-isolate` another spec may have loaded the components already, without the mocks below
  vi.resetModules()
})
// The server renderer has no DOM to render portals into: render their content in place
vi.mock('@xyflow/react', async importOriginal => ({
  ...await importOriginal<typeof import('@xyflow/react')>(),
  ViewportPortal: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('react-dom', async importOriginal => ({
  ...await importOriginal<typeof import('react-dom')>(),
  createPortal: (children: ReactNode) => <div data-testid="portal">{children}</div>,
}))

const LAYER = 'likec4-sticky-headers-layer'

const system = {
  id: scalar.NodeId('system'),
  parent: null,
  children: [scalar.NodeId('system.api')],
  inEdges: [],
  outEdges: [],
  x: 0,
  y: 0,
  width: 400,
  height: 300,
  labelBBox: { x: 0, y: 0, width: 100, height: 24 },
  kind: 'component',
  modelRef: scalar.Fqn('system'),
  title: 'System',
  description: null,
  technology: null,
  color: 'primary',
  shape: 'rectangle',
  style: {},
  level: 0,
  depth: 1,
  tags: [],
} satisfies DiagramNode

const view = {
  _type: 'element',
  _stage: 'layouted',
  id: scalar.ViewId('index'),
  title: 'Index',
  description: null,
  tags: null,
  links: null,
  hash: 'hash',
  autoLayout: { direction: 'TB' },
  nodes: [
    system,
    {
      ...system,
      id: scalar.NodeId('system.api'),
      modelRef: scalar.Fqn('system.api'),
      parent: system.id,
      children: [],
      x: 40,
      y: 60,
      width: 320,
      height: 180,
      title: 'API',
      level: 1,
    },
  ],
  edges: [],
  bounds: { x: 0, y: 0, width: 400, height: 300 },
} satisfies LayoutedElementView

describe('sticky headers of compounds', () => {
  describe('in the diagram', () => {
    const render = (props: { enableStickyCompoundHeaders?: boolean; pannable?: boolean }) =>
      renderToStaticMarkup(<LikeC4Diagram view={view} initialWidth={400} initialHeight={300} {...props} />)

    it('are off by default', () => {
      const html = render({})
      expect(html).toContain('react-flow__node-compound-element')
      expect(html).not.toContain(LAYER)
    })

    it('are on with `enableStickyCompoundHeaders`', () => {
      expect(render({ enableStickyCompoundHeaders: true })).toContain(LAYER)
    })

    it('are off when the diagram cannot be panned', () => {
      expect(render({ enableStickyCompoundHeaders: true, pannable: false })).not.toContain(LAYER)
    })
  })

  describe('in the overlays', () => {
    const model = Builder
      .specification({ elements: ['component'] })
      .model((m, _) => _(m.component('a'), m.component('b'), m.rel('a', 'b')))
      .views((v, _) => _(v.view('index').with(v.$include('*'))))
      .toLikeC4Model()
    const viewId = scalar.ViewId('index')

    const overlays = {
      RelationshipsBrowser: () => (
        <RelationshipsBrowser
          actorRef={createActor(relationshipsBrowserLogic, {
            input: { subject: scalar.Fqn('a'), viewId, scope: 'global' },
          })} />
      ),
      RelationshipDetails: () => (
        <RelationshipDetails
          actorRef={createActor(relationshipDetailsLogic, {
            input: { source: scalar.Fqn('a'), target: scalar.Fqn('b'), viewId },
          })} />
      ),
    }

    const render = (overlay: ReactNode, enableStickyCompoundHeaders?: boolean) =>
      renderToStaticMarkup(
        <MantineProvider>
          <LikeC4ModelProvider likec4model={model}>
            <DiagramFeatures
              overrides={enableStickyCompoundHeaders === undefined ? {} : { enableStickyCompoundHeaders }}>
              <DiagramFeatures.Overlays>{overlay}</DiagramFeatures.Overlays>
            </DiagramFeatures>
          </LikeC4ModelProvider>
        </MantineProvider>,
      )

    it.each(['RelationshipsBrowser', 'RelationshipDetails'] as const)('%s follows the feature', (name) => {
      const off = render(overlays[name]())
      expect(off).toContain('react-flow')
      expect(off).not.toContain(LAYER)
      expect(render(overlays[name](), true)).toContain(LAYER)
    })
  })

  describe('of a compound that is partly out of the view', () => {
    const data = { id: system.id, title: 'System', color: system.color, depth: 1, style: {} }
    const node = {
      id: 'system',
      type: 'compound-element',
      position: { x: -100, y: 20 },
      initialWidth: 1000,
      initialHeight: 400,
      data,
    }
    const nodeProps = {
      id: node.id,
      selectable: true,
      data,
    } as unknown as BaseNodeProps<BaseNode<RequiredData>>

    const render = (stickyHeaders: StickyHeaders | null, position = node.position, nested: Node[] = []) =>
      renderToStaticMarkup(
        <ReactFlowProvider
          initialNodes={[{ ...node, position }, ...nested]}
          initialEdges={[]}
          initialWidth={800}
          initialHeight={600}>
          <StickyHeadersContext.Provider value={stickyHeaders}>
            <CompoundNodeContainer nodeProps={nodeProps}>
              <CompoundTitle data={data} />
            </CompoundNodeContainer>
          </StickyHeadersContext.Provider>
        </ReactFlowProvider>,
      )

    it('are not rendered without the layer', () => {
      const html = render(null)
      expect(html).toContain('likec4-compound-title')
      expect(html).not.toContain('data-testid="portal"')
    })

    it('stick to the left of the view in the layer', () => {
      const html = render({ layer: {} as HTMLElement, top: 0, nodeClickDistance: 2 })
      expect(html).toContain('data-testid="portal"')
      expect(html).toContain('translate(0px, 20px)')
    })

    it('stick below the panels, when the top is out of the view', () => {
      const html = render({ layer: {} as HTMLElement, top: 50, nodeClickDistance: 2 }, { x: 10, y: -100 })
      expect(html).toContain('data-testid="portal"')
      expect(html).toContain('translate(10px, 50px)')
    })

    describe('with a nested compound', () => {
      const nested = { ...node, id: 'system.api', parentId: 'system', position: { x: 10, y: 300 } }
      const inner = { ...node, id: 'system.api.db', parentId: 'system.api', position: { x: 10, y: 40 } }
      const leaf = { ...node, id: 'system.api.db.table', parentId: 'system.api.db', position: { x: 10, y: 50 } }
      const renderWith = (nodes: Node[]) =>
        render({ layer: {} as HTMLElement, top: 50, nodeClickDistance: 2 }, { x: 10, y: -280 }, nodes)

      it('are pushed out by its header', () => {
        expect(renderWith([nested, inner, leaf])).toContain('clip-path:inset(36px')
      })

      it('stay when it is hidden', () => {
        const html = renderWith([{ ...nested, hidden: true }, { ...inner, hidden: true }, leaf])
        expect(html).toContain('translate(10px, 50px)')
        expect(html).not.toContain('clip-path')
      })

      it('are pushed out by the next visible one when it is hidden', () => {
        expect(renderWith([{ ...nested, hidden: true }, inner, leaf])).toContain('clip-path:inset(26px')
      })
    })
  })
})
