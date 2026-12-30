import type { LayoutedDynamicView } from '@likec4/core/types'
import { dynamicViewFlow } from '@likec4/core/types'
import { nonNullable } from '@likec4/core/utils'

const PADDING = 20

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Rounded, so that the snapshots do not depend on the last digits of the solver */
const num = (value: number) => `${Math.round(value * 10) / 10}`

type Box = { x: number; y: number; width: number; height: number }

const rect = ({ x, y, width, height }: Box, attrs: string) =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" ${attrs}/>`

const text = (x: number, y: number, value: string, attrs = '') =>
  `<text x="${num(x)}" y="${num(y)}"${attrs && ` ${attrs}`}>${escape(value)}</text>`

/**
 * Draws a calculated sequence layout as a plain SVG, to look at it and to compare it in snapshots.
 * It shows where things are, it does not repeat how the diagram looks.
 */
export function sequenceLayoutToSvg(
  view: LayoutedDynamicView,
  layout: LayoutedDynamicView.Sequence.Layout,
): string {
  const { actors, steps, compounds, subflows, bounds } = layout
  const flow = dynamicViewFlow(view)
  const bottom = bounds.y + bounds.height

  const ports = new Map(
    actors.flatMap(actor =>
      actor.ports.map(port => [port.id, { ...port, x: actor.x + port.cx, y: actor.y + port.cy }] as const)
    ),
  )
  const port = (id: string) => nonNullable(ports.get(id), `Port "${id}" not found`)

  const visiblePorts = steps.flatMap(step => step.hidden ? [] : [port(step.sourceHandle), port(step.targetHandle)])

  const drawStep = (step: LayoutedDynamicView.Sequence.Step, index: number): string[] => {
    if (step.hidden) {
      return []
    }
    const source = port(step.sourceHandle)
    const target = port(step.targetHandle)
    const isSelfLoop = source.x === target.x
    const line = isSelfLoop
      ? `M ${num(source.x)} ${num(source.y)} h 60 V ${num(target.y)} H ${num(target.x)}`
      : `M ${num(source.x)} ${num(source.y)} L ${num(target.x)} ${num(target.y)}`
    const label = {
      x: Math.min(source.x, target.x) + 12,
      y: source.y + 6,
      width: step.labelBBox?.width ?? 0,
      height: step.labelBBox?.height ?? 0,
    }
    const title = view.edges.find(edge => edge.id === step.id)?.label
    return [
      `<path d="${line}" class="step"/>`,
      ...(step.labelBBox ? [rect(label, 'class="label"')] : []),
      text(label.x + 4, label.y + 14, [`${index + 1}`, title].filter(Boolean).join(' ')),
    ]
  }

  const { x, y, width, height } = {
    x: bounds.x - PADDING,
    y: bounds.y - PADDING,
    width: bounds.width + PADDING * 2,
    height: bounds.height + PADDING * 2,
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x, y, width, height].map(num).join(' ')}" width="${
      num(width)
    }" height="${num(height)}">`,
    `<style>
  text { font: 12px sans-serif; fill: #222 }
  .bounds { fill: #fff; stroke: #bbb; stroke-dasharray: 2 4 }
  .compound { fill: #8883; stroke: #888 }
  .subflow { fill: #a4d1; stroke: #a4d }
  .subflow-title { fill: #a4d }
  .lifeline { stroke: #999; stroke-dasharray: 4 4 }
  .actor { fill: #cde; stroke: #468 }
  .port { fill: #468 }
  .label { fill: #ffec; stroke: #cc8 }
  .step { fill: none; stroke: #222; marker-end: url(#arrow) }
</style>`,
    `<defs><marker id="arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 L8 4 L0 8 z"/></marker></defs>`,
    rect(bounds, 'class="bounds"'),
    ...compounds.flatMap(box => [
      rect(box, 'class="compound"'),
      text(box.x + 6, box.y + 14, box.id),
    ]),
    ...actors.flatMap(({ x, y, width, height, id }) => [
      `<path d="M ${num(x + width / 2)} ${num(y + height)} V ${num(bottom)}" class="lifeline"/>`,
      rect({ x, y, width, height }, 'class="actor"'),
      text(x + width / 2, y + height / 2, id, 'text-anchor="middle"'),
    ]),
    ...subflows.flatMap(box => [
      rect(box, 'class="subflow"'),
      text(box.x + 6, box.y + 14, flow.lookup(box.id)._type, 'class="subflow-title"'),
    ]),
    ...visiblePorts.map(({ x, y, height }) => rect({ x: x - 3, y: y - height / 2, width: 6, height }, 'class="port"')),
    ...steps.flatMap(drawStep),
    '</svg>',
    '',
  ].join('\n')
}
