import type { LayoutedDynamicView, StepPath } from '@likec4/core/types'
import { Builder } from '@likec4/core/builder'
import { dynamicViewFlow } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { sequenceLayoutToSvg } from './__test__/sequence-layout-to-svg'
import { calcSequenceLayout } from './sequence-view'

const model = Builder
  .specification({
    elements: {
      actor: {},
      system: {},
      component: {},
    },
  })
  .model(({ actor, system, component }, _) =>
    _(
      actor('customer'),
      system('shop'),
      component('shop.ui'),
      component('shop.api'),
      component('shop.db'),
      system('bank'),
      component('bank.payments'),
    )
  )
  .views(({ dynamicView, $step, $include }, _) =>
    _(
      dynamicView('steps').with(
        $step('customer -> shop.ui', { title: 'opens' }),
        $step('shop.ui -> shop.api', { title: 'requests the list of products' }),
        $step('shop.api -> shop.db'),
        $step('shop.db -> shop.api', { title: 'returns' }),
        $step('shop.api -> shop.ui', { title: 'returns' }),
      ),
      dynamicView('self-loop').with(
        $step('customer -> shop.api', { title: 'orders' }),
        $step('shop.api -> shop.api', { title: 'validates' }),
        $step('shop.api -> shop.db', { title: 'saves' }),
      ),
      dynamicView('compounds').with(
        $step('customer -> shop.ui', { title: 'pays' }),
        $step('shop.ui -> bank.payments', { title: 'redirects' }),
        $step('bank.payments -> shop.api', { title: 'confirms' }),
        $include('shop'),
        $include('bank'),
      ),
      dynamicView('parallel').with(
        $step('customer -> shop.api', { title: 'orders' }),
        $step.parallel(
          $step('shop.api -> shop.db', { title: 'saves' }),
          $step('shop.api -> bank.payments', { title: 'charges' }),
        ),
        $step('shop.api -> customer', { title: 'confirms' }),
      ),
      dynamicView('alternatives').with(
        $step('customer -> shop.api', { title: 'orders' }),
        $step.alt(
          $step.when(
            $step('shop.api -> bank.payments', { title: 'charges' }),
            $step('bank.payments -> shop.api', { title: 'accepts' }),
          ),
          $step.else(
            $step('shop.api -> customer', { title: 'asks for another card' }),
          ),
        ),
      ),
      dynamicView('try-catch').with(
        $step.try({
          try: [$step('shop.api -> bank.payments', { title: 'charges' })],
          catch: [$step('shop.api -> shop.db', { title: 'saves the error' })],
          finally: [$step('shop.api -> customer', { title: 'responds' })],
        }),
      ),
      dynamicView('nested').with(
        $step('customer -> shop.ui', { title: 'opens' }),
        $step.loop(
          $step('shop.ui -> shop.api', { title: 'polls' }),
          $step.opt(
            $step('shop.api -> shop.db', { title: 'reads' }),
            $step('shop.db -> shop.api', { title: 'returns' }),
          ),
        ),
        $step('shop.ui -> customer', { title: 'shows' }),
      ),
    )
  )
  .toLikeC4Model()

type ViewId = Parameters<typeof model.view>[0]

/**
 * Sizes are set here and not by Graphviz: the layouter needs nothing else from it,
 * and the snapshots change only when the layouter changes
 */
function layoutedView(id: ViewId): LayoutedDynamicView {
  const view = model.view(id).$view
  return {
    ...view,
    nodes: view.nodes.map(node => ({ ...node, x: 0, y: 0, width: 200, height: 100 })),
    edges: view.edges.map(edge => ({
      ...edge,
      points: [[0, 0], [0, 0]],
      labelBBox: edge.label ? { x: 0, y: 0, width: edge.label.length * 7, height: 18 } : null,
    })),
  } as unknown as LayoutedDynamicView
}

async function expectSvg(view: LayoutedDynamicView, name: string, collapsed?: StepPath[]) {
  const svg = sequenceLayoutToSvg(view, calcSequenceLayout(view, collapsed))
  await expect(svg).toMatchFileSnapshot(`__snapshots__/${name}.svg`)
}

describe('calcSequenceLayout', () => {
  it.each(
    [
      'steps',
      'self-loop',
      'compounds',
      'parallel',
      'alternatives',
      'try-catch',
      'nested',
    ] as const,
  )('draws %s', async (id) => {
    await expectSvg(layoutedView(id), id)
  })

  it('draws a collapsed subflow', async () => {
    const view = layoutedView('nested')
    const [loop] = dynamicViewFlow(view).subflows()
    await expectSvg(view, 'nested-collapsed', [loop!.id])
  })

  it('hides only the steps of a collapsed subflow', () => {
    const view = layoutedView('parallel')
    const [par] = dynamicViewFlow(view).subflows()

    expect(calcSequenceLayout(view).steps.map(s => s.hidden ?? false)).toEqual([false, false, false, false])
    expect(calcSequenceLayout(view, [par!.id]).steps.map(s => s.hidden ?? false)).toEqual([false, true, true, false])
  })

  it('returns an empty layout for a view without steps', () => {
    const view = { ...layoutedView('steps'), nodes: [], edges: [], flow: [] }
    expect(calcSequenceLayout(view)).toEqual({
      actors: [],
      steps: [],
      compounds: [],
      subflows: [],
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    })
  })
})
