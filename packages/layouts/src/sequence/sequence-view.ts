import type {
  DiagramEdge,
  DiagramNode,
  LayoutedDynamicView,
  NodeId,
  StepPath,
} from '@likec4/core/types'
import type { SequenceActor, SequenceActorStepPort, Step } from './_types'
import { dynamicViewFlow, parentFlow } from '@likec4/core/types'
import { DefaultMap, invariant, nonNullable } from '@likec4/core/utils'
import { flat, groupByProp, hasAtLeast, map, mapValues, pipe, values } from 'remeda'
import {
  CONTINUOUS_OFFSET,
} from './const'
import { SequenceViewLayouter } from './layouter'
import { buildCompounds } from './utils'

type Port = {
  step: Step
  row: number
  type: 'source' | 'target'
  position: 'left' | 'right' | 'top' | 'bottom'
}

/**
 * Calculates the sequence layout of a dynamic view.
 * Runs on the server when the view is laid out, and in the browser when a subflow is collapsed.
 *
 * @param collapsedFlows Subflows collapsed by the user, their steps are marked as hidden
 */
export function calcSequenceLayout(
  view: LayoutedDynamicView,
  collapsedFlows: StepPath[] = [],
): LayoutedDynamicView.Sequence.Layout {
  const flow = dynamicViewFlow(view)

  const actorNodes = new Set<DiagramNode>()

  const getNode = (id: string) => nonNullable(view.nodes.find(n => n.id === id))

  // Step 1 - prepare steps and actors
  const preparedSteps = [] as Array<{
    edge: DiagramEdge
    source: DiagramNode
    target: DiagramNode
  }>

  for (const edge of view.edges) {
    const source = getNode(edge.source)
    const target = getNode(edge.target)

    if (source.children.length || target.children.length) {
      console.error('Sequence view does not support nested actors')
      continue
    }
    actorNodes.add(source)
    actorNodes.add(target)
    preparedSteps.push({ edge, source, target })
  }

  // Keep initial order of actors
  const actors = view.nodes.filter(n => actorNodes.has(n))
  invariant(actors.length === actorNodes.size, 'actors array must match actorNodes size')

  if (preparedSteps.length === 0 || !hasAtLeast(actors, 1)) {
    return {
      actors: [],
      steps: [],
      compounds: [],
      subflows: [],
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    } satisfies LayoutedDynamicView.Sequence.Layout
  }

  const actorPorts = new DefaultMap<DiagramNode, Port[]>(() => [])

  const steps = [] as Array<Step>

  let row = 0, prevStep: Step | undefined

  for (const { edge, source, target } of preparedSteps) {
    let sourceColumn = actors.indexOf(source)
    let targetColumn = actors.indexOf(target)

    const isSelfLoop = source === target
    const isBack = sourceColumn > targetColumn
    const parent = parentFlow(edge.id)

    let isContinuing = false
    if (prevStep && prevStep.target == source && prevStep.parent === parent) {
      isContinuing = prevStep.isSelfLoop !== isSelfLoop || prevStep.isBack === isBack
    }

    if (!isContinuing && prevStep) {
      row++
    }

    const step: Step = {
      id: edge.id as StepPath,
      from: {
        column: sourceColumn,
        row,
      },
      to: {
        column: targetColumn,
        row: isSelfLoop ? ++row : row,
      },
      edge,
      isSelfLoop,
      isBack,
      parent,
      offset: isContinuing ? (prevStep?.offset ?? 0) + CONTINUOUS_OFFSET : 0,
      source,
      target,
      label: edge.labelBBox
        ? {
          height: edge.labelBBox.height + 8 + (edge.navigateTo ? 20 : 0),
          width: edge.labelBBox.width + 16,
          text: edge.label,
        }
        : null,
    }
    steps.push(step)
    actorPorts.get(source).push({ step, row, type: 'source', position: isBack && !isSelfLoop ? 'left' : 'right' })
    actorPorts.get(target).push({ step, row, type: 'target', position: isBack || isSelfLoop ? 'right' : 'left' })
    prevStep = step
  }

  const layout = new SequenceViewLayouter({
    actors,
    steps,
    compounds: buildCompounds(actors, view.nodes),
    flow,
    collapsedFlows,
  })

  const bounds = layout.getViewBounds()

  const compounds = pipe(
    layout.getCompoundBoxes(),
    map(({ node, ...box }) => ({ ...box, id: node.id, origin: node.id })),
    groupByProp('id'),
    mapValues((boxes, id) => {
      if (hasAtLeast(boxes, 2)) {
        return map(boxes, (box, i) => ({ ...box, id: `${id}-${i + 1}` as NodeId }))
      }
      return boxes
    }),
    values(),
    flat(),
  )

  return {
    actors: actors.map(actor => toSeqActor({ actor, ports: actorPorts.get(actor), layout })),
    compounds,
    steps: map(steps, s => ({
      id: s.id,
      sourceHandle: s.id + '_source',
      targetHandle: s.id + '_target',
      ...layout.isStepCollapsed(s) && ({ hidden: true }),
      ...s.label && ({
        labelBBox: {
          width: s.label.width,
          height: s.label.height,
        },
      }),
    })),
    subflows: layout.getSubflowAreas(),
    bounds,
  }
}

function toSeqActor({ actor, ports, layout }: {
  actor: DiagramNode
  ports: Port[]
  layout: SequenceViewLayouter
}): SequenceActor {
  const { x, y, width, height } = layout.getActorBox(actor)
  return {
    id: actor.id,
    x,
    y,
    width,
    height,
    ports: ports.map((p): SequenceActorStepPort => {
      const bbox = layout.getPortCenter(p.step, p.type)
      return ({
        id: `${p.step.id}_${p.type}`,
        cx: bbox.cx - x,
        cy: bbox.cy - y,
        height: bbox.height,
        type: p.type,
        position: p.position,
        ...layout.isStepCollapsed(p.step) && ({ hidden: true }),
      })
    }),
  }
}
