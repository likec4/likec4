import { type DiffSummary, type EdgeId, type NodeId, RichText } from '@likec4/core/types'
import { MarkdownWithRefs, selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { deepEqual } from 'fast-equals'
import { type MouseEvent, useEffect, useEffectEvent, useRef } from 'react'
import { useModelDiffState } from '../../components/model-diff/state'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { RecipeButton } from '../ui/buttons'
import { DockBody } from '../ui/dock'
import { RowButton, RowList } from '../ui/rows'
import { Section, SectionTitle } from '../ui/sections'
import { ChangeTag, ChangeTags, EdgeEnds, NodeLabel } from './change-rows'
import { indentOf } from './indent'
import { useLightUp } from './selection-highlight'

const selectShown = selectDiagramContext(ctx => ({
  viewId: ctx.view.id,
  isDynamic: ctx.view._type === 'dynamic',
  selectedNode: ctx.nodeSelectionOrder.at(-1) ?? null,
  selectedEdges: ctx.xyedges.filter(e => e.selected).map(e => e.data.id),
  nodes: ctx.view.nodes,
}), deepEqual)

/**
 * The left dock while a model diff is selected: what the diff is about and what it changes in the view shown.
 * The views it changes are in the other tab of the dock (`ChangedViews`): they are the same in all modes.
 * A row lights its element (relationship) up on the diagram, a click selects it and brings it to the center.
 * One that the diagram does not have in this mode (added in “As-is”, removed in “To-be”) is dimmed:
 * a click on it switches to “Changes”, which has both. A click outside of the rows deselects.
 */
export function ModelDiffChanges() {
  const { $diffs } = useLikeC4ProjectContext()
  const diffs = useStore($diffs)
  const { diffId } = useModelDiffState()
  const refActions = useInspectorRefActions()
  const diagram = useDiagram()
  const diff = diffs.find(d => d.id === diffId)
  if (!diff) {
    return null
  }
  const description = RichText.from(diff.description)

  // as a click on the empty canvas does
  const deselect = (event: MouseEvent<HTMLElement>) => {
    if (event.target instanceof Element && !event.target.closest('button, a')) {
      diagram.select()
    }
  }

  return (
    <DockBody padding="3" onClick={deselect}>
      {description.nonEmpty && (
        <Section>
          <MarkdownWithRefs value={description} refActions={refActions} />
        </Section>
      )}
      <ChangesOfView diff={diff} />
    </DockBody>
  )
}

/**
 * What the diff changes in the view shown
 */
function ChangesOfView({ diff }: { diff: DiffSummary }) {
  const { viewId, isDynamic, selectedNode, selectedEdges, nodes: shownNodes } = useDiagramSelector(selectShown)
  const { $diffChanges, $viewmodel, selectCompareMode } = useLikeC4ProjectContext()
  const changes = useStore($diffChanges(viewId))
  const isInModel = useStore($viewmodel(viewId)) !== null
  const tab = useTab()
  const diagram = useDiagram()
  const lightUp = useLightUp()

  type Target = { node: NodeId } | { edge: EdgeId }
  const pick = (target: Target) => {
    if ('node' in target) {
      diagram.select({ nodes: [target.node] })
      diagram.centerViewportOnNode(target.node)
    } else {
      diagram.select({ edges: [target.edge] })
      diagram.centerViewportOnEdge(target.edge)
    }
  }
  // picked here while the diagram does not have it: there once the mode is switched
  const picked = useRef<Target | null>(null)
  const pickPicked = useEffectEvent(() => {
    const target = picked.current
    picked.current = null
    if (target) {
      pick(target)
    }
  })
  useEffect(() => pickPicked(), [shownNodes])

  const pickRow = (target: Target, isShown: boolean) => {
    if (isShown) {
      pick(target)
      return
    }
    picked.current = target
    selectCompareMode('changes')
  }

  if (!changes) {
    return (
      <styled.div display="flex" flexDirection="column" alignItems="flex-start" gap="2">
        <styled.p margin="0" textStyle="caption" color="text.dimmed">
          {diff.views.length > 0 ? 'The diff doesn’t change the view shown' : 'The diff changes no views'}
        </styled.p>
        {diff.views.length > 0 && (
          <RecipeButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => tab.send({ type: 'leftDock.showViews' })}
          >
            Show changed views
          </RecipeButton>
        )}
      </styled.div>
    )
  }

  return (
    <>
      {!isInModel && (
        <Section>
          <styled.p margin="0" textStyle="caption" color="text.dimmed">
            The view shown exists only in this diff
          </styled.p>
        </Section>
      )}
      {changes.nodes.length > 0 && (
        <Section>
          <SectionTitle>Elements</SectionTitle>
          <RowList>
            {changes.nodes.map(node => (
              <RowButton
                key={node.id}
                flexWrap="wrap"
                style={{ paddingInlineStart: indentOf(node.depth) }}
                {...!node.isShown && { color: 'text.dimmed' }}
                aria-current={node.isShown && node.id === selectedNode}
                onClick={() => pickRow({ node: node.id }, node.isShown)}
                {...node.lightUp && lightUp({ node: node.lightUp })}
              >
                <NodeLabel node={node} />
                <ChangeTags>
                  {node.change.map(c => <ChangeTag key={c.label} kind={c.kind}>{c.label}</ChangeTag>)}
                </ChangeTags>
              </RowButton>
            ))}
          </RowList>
        </Section>
      )}
      {changes.edges.length > 0 && (
        <Section>
          <SectionTitle>{isDynamic ? 'Steps' : 'Relationships'}</SectionTitle>
          <RowList>
            {changes.edges.map(edge => (
              <RowButton
                key={edge.id}
                flexWrap="wrap"
                {...!edge.isShown && { color: 'text.dimmed' }}
                aria-current={edge.isShown && selectedEdges.includes(edge.id)}
                onClick={() => pickRow({ edge: edge.id }, edge.isShown)}
                {...edge.isShown && lightUp({ edge: edge.id })}
              >
                <EdgeEnds source={edge.source} target={edge.target} />
                <ChangeTags>
                  {edge.change.map(c => <ChangeTag key={c.label} kind={c.kind}>{c.label}</ChangeTag>)}
                </ChangeTags>
              </RowButton>
            ))}
          </RowList>
        </Section>
      )}
    </>
  )
}
