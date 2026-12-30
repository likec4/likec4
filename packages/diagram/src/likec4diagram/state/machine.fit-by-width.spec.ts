import type { BBox } from '@likec4/core/geometry'
import type { LayoutedDynamicView } from '@likec4/core/types'
import { scalar } from '@likec4/core/types'
import { describe, vi } from 'vitest'
import { type CreateDiagramOptions, dynamicView, elementView, it } from './__tests__/fixtures'

const sequenceView = (bounds: BBox, overrides: Partial<LayoutedDynamicView> = {}) =>
  dynamicView({
    id: scalar.ViewId('sequence-view'),
    variant: 'sequence',
    sequenceLayout: { actors: [], compounds: [], subflows: [], steps: [], bounds },
    ...overrides,
  })

const tall: BBox = { x: 0, y: 0, width: 1960, height: 4000 }
const small: BBox = { x: 0, y: 0, width: 400, height: 200 }

const options = {
  features: { enableFitView: true, enableFitSequenceByWidth: true },
  canvas: { width: 1000, height: 800 },
  input: { fitViewPadding: { top: '60px', bottom: '20px', left: '10px', right: '10px' } },
} satisfies CreateDiagramOptions

describe('sequence view fitted by width', () => {
  it('takes the whole width and starts under the top padding', ({ createDiagram, expect }) => {
    const { canvas } = createDiagram({ ...options, view: sequenceView(tall) })
    expect(canvas?.viewport).toEqual({ x: 10, y: 60, zoom: 0.5 })
  })

  it('is never above 100%, and in the middle if it is not too tall', ({ createDiagram, expect }) => {
    const { canvas } = createDiagram({ ...options, view: sequenceView(small) })
    expect(canvas?.viewport).toEqual({ x: 300, y: 320, zoom: 1 })
  })

  it('goes back to 100% from a closer zoom', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ ...options, view: sequenceView(small) })
    diagram.moveViewport({ x: 0, y: 0, zoom: 2 })
    diagram.send({ type: 'xyflow.fitDiagram' })
    vi.runAllTimers()
    expect(diagram.canvas?.viewport.zoom).toBe(1)
  })

  it('is shown whole without the feature', ({ createDiagram, expect }) => {
    const { canvas } = createDiagram({ ...options, features: { enableFitView: true }, view: sequenceView(tall) })
    expect(canvas?.viewport.zoom).toBeCloseTo(720 / 4000)
  })

  it('keeps the zoom when the variant is switched without the feature', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ ...options, features: { enableFitView: true }, view: sequenceView(tall) })
    const zoom = diagram.canvas?.viewport.zoom
    diagram.send({ type: 'switch.dynamicViewVariant', variant: 'diagram' })
    vi.runAllTimers()
    expect(diagram.canvas?.viewport.zoom).toBe(zoom)
  })

  it('leaves the diagram variant whole, and fits anew when the variant is switched', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      ...options,
      view: sequenceView(tall, { bounds: { x: 0, y: 0, width: 980, height: 1440 } }),
    })
    diagram.send({ type: 'switch.dynamicViewVariant', variant: 'diagram' })
    vi.runAllTimers()
    expect(diagram.canvas?.viewport.zoom).toBe(0.5)
    expect(diagram.canvas?.viewport.y).toBe(60)

    diagram.send({ type: 'switch.dynamicViewVariant', variant: 'sequence' })
    vi.runAllTimers()
    expect(diagram.canvas?.viewport).toEqual({ x: 10, y: 60, zoom: 0.5 })
  })

  it('is fitted so when the diagram navigates to it', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      ...options,
      view: elementView(),
      // navigating keeps the variant the diagram draws dynamic views in
      input: { ...options.input, dynamicViewVariant: 'sequence' },
    })
    diagram.updateView(sequenceView(tall))
    vi.runAllTimers()
    expect(diagram.context.dynamicViewVariant).toBe('sequence')
    expect(diagram.canvas?.viewport).toEqual({ x: 10, y: 60, zoom: 0.5 })
  })
})
