import type {
  DiagramEdgeDriftReason,
  DiagramNodeDriftReason,
  EdgeId,
  LayoutedView,
  LayoutedViewDriftReason,
  LayoutType,
  NodeId,
  NonEmptyReadonlyArray,
} from '@likec4/core/types'
import { sortNaturalByFqn } from '@likec4/core/utils'
import { selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useDebouncedCallback } from '@mantine/hooks'
import { IconArrowNarrowRight } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { difference, filter, hasAtLeast, map, pipe } from 'remeda'
import { RowList } from './inspector/parts'
import { DockBody, RowButton, Section, SectionTitle } from './ui'

type DriftKind = 'added' | 'removed' | 'changed'

const viewDrifts: Record<LayoutedViewDriftReason, { label: string; kind: DriftKind }> = {
  'removed': { label: 'The view was removed', kind: 'removed' },
  'type-changed': { label: 'The view type changed', kind: 'changed' },
  'nodes-added': { label: 'Elements were added', kind: 'added' },
  'nodes-removed': { label: 'Elements were removed', kind: 'removed' },
  'nodes-drift': { label: 'Elements changed', kind: 'changed' },
  'edges-added': { label: 'Relationships were added', kind: 'added' },
  'edges-removed': { label: 'Relationships were removed', kind: 'removed' },
  'edges-drift': { label: 'Relationships changed', kind: 'changed' },
}

const nodeDrifts: Record<DiagramNodeDriftReason, { label: string; kind: DriftKind }> = {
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

const edgeDrifts: Record<DiagramEdgeDriftReason, { label: string; kind: DriftKind }> = {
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
 * The drifts of the view itself, without those its elements and relationships show:
 * a manual layout lists what was removed, the latest auto layout what was added
 */
const ownViewDrifts = (drifts: ReadonlyArray<LayoutedViewDriftReason>, layout: LayoutType) =>
  difference(
    drifts,
    layout === 'manual'
      ? ['edges-drift', 'nodes-drift', 'edges-removed', 'nodes-removed'] satisfies LayoutedViewDriftReason[]
      : ['edges-drift', 'nodes-drift', 'edges-added', 'nodes-added'] satisfies LayoutedViewDriftReason[],
  )

const titleOf = (view: LayoutedView, nodeId: NodeId) => view.nodes.find(n => n.id === nodeId)?.title ?? nodeId

const selectDrifts = selectDiagramContext(ctx => ({
  view: ownViewDrifts(ctx.view.drifts ?? [], ctx.view._layout ?? 'auto'),
  nodes: pipe(
    ctx.view.nodes,
    filter(hasDrifts),
    map(n => ({ id: n.id, title: n.title, drifts: n.drifts })),
    sortNaturalByFqn(),
  ),
  edges: pipe(
    ctx.view.edges,
    filter(hasDrifts),
    map(e => ({
      id: e.id,
      source: titleOf(ctx.view, e.source),
      target: titleOf(ctx.view, e.target),
      drifts: e.drifts,
    })),
  ),
}), deepEqual)

/**
 * The left dock while the diagram compares its manual layout with the latest auto layout:
 * what drifted, in the layout shown. A row lights its node (edge) up on the diagram, a click brings it to the center.
 * A copy of the drifts of the compare panel of the diagram, in the look of the shell.
 */
export function LayoutDrifts() {
  const { view, nodes, edges } = useDiagramSelector(selectDrifts)
  const diagram = useDiagram()

  const unhighlight = useDebouncedCallback(() => diagram.unhighlightAll(), 250)
  const highlight = (target: { node: NodeId } | { edge: EdgeId }) => {
    unhighlight.cancel()
    if ('node' in target) {
      diagram.highlightNode(target.node)
    } else {
      diagram.highlightEdge(target.edge)
    }
  }
  // by the pointer and by the keyboard alike
  const lightUp = (target: { node: NodeId } | { edge: EdgeId }) => ({
    onMouseEnter: () => highlight(target),
    onFocus: () => highlight(target),
    onMouseLeave: unhighlight,
    onBlur: unhighlight,
  })

  if (view.length === 0 && nodes.length === 0 && edges.length === 0) {
    return (
      <DockBody padding="3">
        <styled.p margin="0" textStyle="caption" color="text.dimmed">Nothing drifted in this layout</styled.p>
      </DockBody>
    )
  }

  return (
    <DockBody padding="3">
      {view.length > 0 && (
        <Section>
          <SectionTitle>View</SectionTitle>
          <styled.ul margin="0" padding="0" listStyle="none" display="flex" flexDirection="column" gap="1">
            {view.map(drift => (
              <styled.li key={drift} display="flex" alignItems="center" gap="2" textStyle="control">
                <DriftDot aria-hidden kind={viewDrifts[drift].kind} />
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
                onClick={() => diagram.centerViewportOnNode(node.id)}
                {...lightUp({ node: node.id })}
              >
                <span>{node.title}</span>
                <DriftTags>
                  {node.drifts.map(d => <DriftTag key={d} kind={nodeDrifts[d].kind}>{nodeDrifts[d].label}</DriftTag>)}
                </DriftTags>
              </RowButton>
            ))}
          </RowList>
        </Section>
      )}
      {edges.length > 0 && (
        <Section>
          <SectionTitle>Relationships</SectionTitle>
          <RowList>
            {edges.map(edge => (
              <RowButton
                key={edge.id}
                flexWrap="wrap"
                onClick={() => diagram.centerViewportOnEdge(edge.id)}
                {...lightUp({ edge: edge.id })}
              >
                <styled.span display="flex" alignItems="center" gap="1" minWidth="0">
                  <styled.span truncate>{edge.source}</styled.span>
                  <IconArrowNarrowRight size={14} stroke={1.5} aria-label="to" style={{ flex: 'none' }} />
                  <styled.span truncate>{edge.target}</styled.span>
                </styled.span>
                <DriftTags>
                  {edge.drifts.map(d => <DriftTag key={d} kind={edgeDrifts[d].kind}>{edgeDrifts[d].label}</DriftTag>)}
                </DriftTags>
              </RowButton>
            ))}
          </RowList>
        </Section>
      )}
    </DockBody>
  )
}

const DriftTags = styled('span', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1',
  },
})

const DriftTag = styled('span', {
  base: {
    flex: 'none',
    paddingInline: '1.5',
    borderRadius: 'xs',
    borderWidth: 'default',
    borderStyle: 'solid',
    textStyle: 'caption',
    fontWeight: 'medium',
    lineHeight: '[18px]',
  },
  variants: {
    kind: {
      removed: {
        color: 'likec4.diff.removed',
        backgroundColor: 'likec4.diff.removed/5',
        borderColor: 'likec4.diff.removed/40',
      },
      added: {
        // the green fill is too dark for small text on the dock
        color: 'status.success.light.text',
        backgroundColor: 'likec4.diff.added/5',
        borderColor: 'likec4.diff.added/40',
      },
      changed: {
        color: 'likec4.diff.modified',
        backgroundColor: 'likec4.diff.modified/5',
        borderColor: 'likec4.diff.modified/40',
      },
    },
  },
})

const DriftDot = styled('span', {
  base: {
    flex: 'none',
    width: '[8px]',
    height: '[8px]',
    borderRadius: '[50%]',
  },
  variants: {
    kind: {
      removed: { backgroundColor: 'likec4.diff.removed' },
      added: { backgroundColor: 'likec4.diff.added' },
      changed: { backgroundColor: 'likec4.diff.modified' },
    },
  },
})
