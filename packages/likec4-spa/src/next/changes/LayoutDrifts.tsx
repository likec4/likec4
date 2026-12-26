import type {
  DiagramEdgeDriftReason,
  DiagramNodeDriftReason,
  LayoutedView,
  LayoutedViewDriftReason,
  LayoutType,
  NodeId,
  NonEmptyReadonlyArray,
} from '@likec4/core/types'
import { selectDiagramContext, useDiagram, useDiagramCompareLayout, useDiagramSelector } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { deepEqual } from 'fast-equals'
import { type MouseEvent, useEffect, useEffectEvent, useRef } from 'react'
import { filter, hasAtLeast, map, partition, pipe } from 'remeda'
import { useLikeC4ViewContext } from '../../context/safeCtx'
import { DockBody } from '../ui/dock'
import { RowButton, RowList } from '../ui/rows'
import { Section, SectionTitle } from '../ui/sections'
import { type ChangeKind, ChangeDot, ChangeTag, ChangeTags, EdgeEnds, NodeLabel } from './change-rows'
import { indentOf } from './indent'
import { useLightUp } from './selection-highlight'

/** The drifts of the view as a whole, those of its elements and relationships are in their own lists */
const viewDrifts = {
  'removed': { label: 'The view was removed', kind: 'removed' },
  'type-changed': { label: 'The view type changed', kind: 'changed' },
} as const satisfies Partial<Record<LayoutedViewDriftReason, { label: string; kind: ChangeKind }>>

const isViewDrift = (drift: LayoutedViewDriftReason): drift is keyof typeof viewDrifts => drift in viewDrifts

const nodeDrifts: Record<DiagramNodeDriftReason, { label: string; kind: ChangeKind }> = {
  'removed': { label: 'removed', kind: 'removed' },
  'added': { label: 'added', kind: 'added' },
  'label-changed': { label: 'label', kind: 'changed' },
  'modelRef-changed': { label: 'element', kind: 'changed' },
  'parent-changed': { label: 'parent', kind: 'changed' },
  'children-changed': { label: 'children', kind: 'changed' },
  'became-compound': { label: 'now has children', kind: 'changed' },
  'became-leaf': { label: 'no children', kind: 'changed' },
  'shape-changed': { label: 'shape', kind: 'changed' },
}

const edgeDrifts: Record<DiagramEdgeDriftReason, { label: string; kind: ChangeKind }> = {
  'removed': { label: 'removed', kind: 'removed' },
  'added': { label: 'added', kind: 'added' },
  'label-added': { label: 'label added', kind: 'added' },
  'label-removed': { label: 'label removed', kind: 'removed' },
  'label-changed': { label: 'label', kind: 'changed' },
  'notes-changed': { label: 'notes', kind: 'changed' },
  'direction-changed': { label: 'direction', kind: 'changed' },
  'source-changed': { label: 'source', kind: 'changed' },
  'target-changed': { label: 'target', kind: 'changed' },
}

const hasDrifts = <T, E extends { drifts?: ReadonlyArray<T> | null | undefined }>(
  item: E,
): item is E & { drifts: NonEmptyReadonlyArray<T> } => !!item.drifts && hasAtLeast(item.drifts, 1)

/**
 * What the layout shown can not list, as only the other one has it:
 * the manual layout has no new relationships, the latest auto layout has no removed ones
 */
const onlyInOtherLayout = (
  drifts: ReadonlyArray<LayoutedViewDriftReason>,
  layout: LayoutType,
): 'added' | 'removed' | null => {
  const kind = layout === 'manual' ? 'added' : 'removed'
  return drifts.includes(`edges-${kind}`) ? kind : null
}

/** Whether only one of the layouts has the node (the edge): there is nothing to compare it with in the other one */
const isInOneLayout = ({ drifts }: { drifts: ReadonlyArray<string> }) =>
  drifts.includes('added') || drifts.includes('removed')

/**
 * What both layouts have goes first, in the same order: its row stays under the pointer when a click switches the layout
 */
const inBothLayoutsFirst = <E extends { drifts: ReadonlyArray<string> }>(items: ReadonlyArray<E>): E[] => {
  const [onlyHere, inBoth] = partition(items, isInOneLayout)
  return [...inBoth, ...onlyHere]
}

const titleOf = (view: LayoutedView, nodeId: NodeId) => view.nodes.find(n => n.id === nodeId)?.title ?? nodeId

const selectDrifts = selectDiagramContext(ctx => ({
  view: filter(ctx.view.drifts ?? [], isViewDrift),
  viewId: ctx.view.id,
  shownLayout: ctx.view._layout ?? 'auto',
  selectedNode: ctx.nodeSelectionOrder.at(-1) ?? null,
  otherEdges: onlyInOtherLayout(ctx.view.drifts ?? [], ctx.view._layout ?? 'auto'),
  edges: pipe(
    ctx.view.edges,
    filter(hasDrifts),
    map(e => ({
      id: e.id,
      source: titleOf(ctx.view, e.source),
      target: titleOf(ctx.view, e.target),
      drifts: e.drifts,
      selected: ctx.xyedges.some(xy => xy.selected && xy.data.id === e.id),
    })),
    inBothLayoutsFirst,
  ),
}), deepEqual)

/**
 * The left dock while the diagram compares its manual layout with the latest auto layout:
 * what drifted, in the layout shown. A row lights its node (edge) up on the diagram, a click brings it to the center.
 * A click selects it too, and the row of what is selected is the current one. A click outside of the rows deselects.
 * A click on the current row switches to the other layout, to compare the two back and forth,
 * unless the other layout does not have it: then the click only brings it back to the center.
 * The elements are a tree, with those that only the other layout has: a click on such one switches to it.
 * What is selected stays lit up ({@link useLightUp}).
 * The diagram keeps the selected node (an end of the relationship) in place when the layout is switched, to compare the two.
 * A copy of the drifts of the compare panel of the diagram, in the look of the shell.
 */
export function LayoutDrifts() {
  const { view, viewId, shownLayout, selectedNode, edges, otherEdges } = useDiagramSelector(selectDrifts)
  const viewAtoms = useLikeC4ViewContext()
  const driftedNodes = useStore(viewAtoms.$driftedNodes)
  // the diagram may be of the previous view for a moment
  const nodes = viewAtoms.viewId === viewId ? driftedNodes?.[shownLayout] ?? [] : []
  const diagram = useDiagram()
  const [{ layout }, { switchLayout }] = useDiagramCompareLayout()
  const switchToOther = () => switchLayout(layout === 'manual' ? 'auto' : 'manual')

  // a node of the other layout, picked here: on the diagram once that layout is shown
  const picked = useRef<NodeId | null>(null)
  const pickNode = (nodeId: NodeId) => {
    // the selected node stays in place when the layout is switched
    diagram.select({ nodes: [nodeId] })
    diagram.centerViewportOnNode(nodeId)
  }
  const pickPicked = useEffectEvent(() => {
    const nodeId = picked.current
    picked.current = null
    if (nodeId && nodes.some(n => n.id === nodeId && n.isShown)) {
      pickNode(nodeId)
    }
  })
  useEffect(() => pickPicked(), [shownLayout])

  const lightUp = useLightUp()

  // as a click on the empty canvas does
  const deselect = (event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && !event.target.closest('button')) {
      diagram.select()
    }
  }

  const hasEdges = edges.length > 0 || otherEdges !== null

  if (view.length === 0 && nodes.length === 0 && !hasEdges) {
    return (
      <DockBody padding="3" onClick={deselect}>
        <styled.p margin="0" textStyle="caption" color="text.dimmed">Nothing drifted in this layout</styled.p>
      </DockBody>
    )
  }

  return (
    <DockBody padding="3" onClick={deselect}>
      {view.length > 0 && (
        <Section>
          <SectionTitle>View</SectionTitle>
          <styled.ul margin="0" padding="0" listStyle="none" display="flex" flexDirection="column" gap="1">
            {view.map(drift => (
              <styled.li key={drift} display="flex" alignItems="center" gap="2" textStyle="control">
                <ChangeDot aria-hidden kind={viewDrifts[drift].kind} />
                {viewDrifts[drift].label}
              </styled.li>
            ))}
          </styled.ul>
        </Section>
      )}
      {nodes.length > 0 && (
        <Section>
          <SectionTitle>Elements</SectionTitle>
          <RowList>
            {nodes.map(node => (
              <RowButton
                key={node.id}
                flexWrap="wrap"
                style={{ paddingInlineStart: indentOf(node.depth) }}
                {...!node.isShown && { color: 'text.dimmed' }}
                aria-current={node.isShown && node.id === selectedNode}
                onClick={() => {
                  if (!node.isShown) {
                    picked.current = node.id
                    switchToOther()
                    return
                  }
                  if (node.id === selectedNode && !isInOneLayout(node)) {
                    switchToOther()
                    return
                  }
                  pickNode(node.id)
                }}
                {...node.lightUp && lightUp({ node: node.lightUp })}
              >
                <NodeLabel node={node} />
                <ChangeTags>
                  {node.drifts.map(d => <ChangeTag key={d} kind={nodeDrifts[d].kind}>{nodeDrifts[d].label}</ChangeTag>)}
                </ChangeTags>
              </RowButton>
            ))}
          </RowList>
        </Section>
      )}
      {hasEdges && (
        <Section>
          <SectionTitle>Relationships</SectionTitle>
          <RowList>
            {edges.map(edge => (
              <RowButton
                key={edge.id}
                flexWrap="wrap"
                aria-current={edge.selected}
                onClick={() => {
                  if (edge.selected && !isInOneLayout(edge)) {
                    switchToOther()
                    return
                  }
                  diagram.select({ edges: [edge.id] })
                  diagram.centerViewportOnEdge(edge.id)
                }}
                {...lightUp({ edge: edge.id })}
              >
                <EdgeEnds source={edge.source} target={edge.target} />
                <ChangeTags>
                  {edge.drifts.map(d => <ChangeTag key={d} kind={edgeDrifts[d].kind}>{edgeDrifts[d].label}</ChangeTag>)}
                </ChangeTags>
              </RowButton>
            ))}
            {otherEdges && <OtherLayoutRow kind={otherEdges} />}
          </RowList>
        </Section>
      )}
    </DockBody>
  )
}

/**
 * The end of the relationships: there is more in the other layout, a click switches to it
 */
function OtherLayoutRow({ kind }: { kind: 'added' | 'removed' }) {
  const [, { switchLayout }] = useDiagramCompareLayout()
  const isAdded = kind === 'added'
  return (
    <RowButton color="text.dimmed" onClick={() => switchLayout(isAdded ? 'auto' : 'manual')}>
      <span>{isAdded ? 'New relationships added in Latest' : 'Removed relationships are in Manual'}</span>
      <ChangeDot aria-hidden kind={kind} />
    </RowButton>
  )
}
