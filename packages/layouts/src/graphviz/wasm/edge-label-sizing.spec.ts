import { Builder } from '@likec4/core/builder'
import { EdgeLabelMetrics } from '@likec4/core/styles'
import { describe, it } from 'vitest'
import { GraphvizLayouter } from '../GraphvizLayoter'
import { GraphvizWasmAdapter } from './GraphvizWasmAdapter'

const longTechnology = 'dwframework::dwBaseDrainerTemplate<dwObjectArray_t>::CGFNodeChannelPacketFingerprint_v2'

function buildModel() {
  return Builder
    .specification({
      elements: {
        el: {},
      },
    })
    .model(({ el, rel }, _) =>
      _(
        el('a'),
        el('b'),
        el('c'),
        rel('a', 'b', { title: 'short', technology: longTechnology }),
        rel('a', 'c', { title: 'short', technology: 'HTTPS' }),
      )
    )
    .views(({ view, $include }, _) => _(view('index', $include('*'))))
    .toLikeC4Model()
}

async function layoutIndex(model: ReturnType<typeof buildModel>) {
  const layouter = new GraphvizLayouter(new GraphvizWasmAdapter())
  const { diagram } = await layouter.layout({
    view: model.view('index').$view,
    styles: model.$styles,
  })
  return diagram
}

describe('edge label sizing', () => {
  it('limits label box of a long technology to maxTextWidth', async ({ expect }) => {
    const diagram = await layoutIndex(buildModel())
    const { maxTextWidth, paddingInline } = EdgeLabelMetrics
    const maxWidth = maxTextWidth + 2 * paddingInline

    const long = diagram.edges.find(e => e.technology === longTechnology)
    const short = diagram.edges.find(e => e.technology === 'HTTPS')
    expect(long?.labelBBox).toBeTruthy()
    expect(short?.labelBBox).toBeTruthy()

    // the long technology fills the label up to the limit, but not beyond
    expect(Math.abs(long!.labelBBox!.width - maxWidth)).toBeLessThanOrEqual(1)
    // short technology keeps its natural width
    expect(short!.labelBBox!.width).toBeLessThan(maxWidth / 2)
  })
})
