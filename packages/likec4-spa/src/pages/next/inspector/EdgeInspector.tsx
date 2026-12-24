import type { LikeC4Model } from '@likec4/core/model'
import type { EdgeId, ViewId } from '@likec4/core/types'
import { MarkdownWithRefs, useDiagram, useLikeC4Styles } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { useStore } from '@nanostores/react'
import { IconArrowRight } from '@tabler/icons-react'
import { partition } from 'remeda'
import { useLikeC4ProjectContext } from '../../../context/safeCtx'
import { useNavigateToView } from '../hooks'
import { LinkButton } from '../LinkButton'
import { DockBody, Section, SectionTitle } from '../ui'
import { useInspectorRefActions } from './hooks'
import { Swatch, Tags } from './parts'
import { ViewInspector } from './ViewInspector'

/** A button of the `button` recipe */
const OutlineButton = styled('button', button, {
  defaultProps: {
    type: 'button',
    variant: 'outline',
    size: 'sm',
  },
})

/**
 * Inspector of an edge of the view: its endpoints and the relationships it stands for, those between
 * the endpoints themselves first, then those resolved from their nested elements.
 * In place of the popover of the diagram. An edge the view no longer has shows the view.
 */
export function EdgeInspector({ viewId, edgeId }: { viewId: ViewId; edgeId: EdgeId }) {
  const diagram = useDiagram()
  const styles = useLikeC4Styles()
  const navigateToView = useNavigateToView()
  const viewmodel = useLikeC4ProjectContext().$viewmodel(viewId)
  const edge = useStore(viewmodel)?.findEdge(edgeId)
  if (!edge) {
    return <ViewInspector viewId={viewId} />
  }
  // An instance of a deployment view refers to both: its element, for relationships of the model,
  // and itself, for relationships of the deployment
  const modelEnds = [edge.source.element?.id, edge.target.element?.id]
  const deploymentEnds = [edge.source.deployment?.id, edge.target.deployment?.id]

  const relationships = [...edge.relationships()]
  const [direct, nested] = partition(
    relationships,
    r => {
      const [source, target] = r.isDeploymentRelation() ? deploymentEnds : modelEnds
      return r.source.id === source && r.target.id === target
    },
  )
  const fill = styles.colors(edge.source.color).elements.fill
  const targetFill = styles.colors(edge.target.color).elements.fill
  const navigateTo = edge.navigateTo

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header paddingInlineEnd="[var(--inspector-actions, 32px)]" marginBottom="4">
        <styled.div textStyle="caption" color="text.dimmed">
          {relationships.length === 1 ? 'Relationship' : `${relationships.length} relationships`}
        </styled.div>
        <styled.h1
          margin="0"
          marginTop="1"
          textStyle="sectionTitle"
          color="text.heading"
          display="flex"
          flexWrap="wrap"
          alignItems="center"
          columnGap="2"
          overflowWrap="anywhere"
        >
          <Swatch fill={fill} />
          {edge.source.title}
          <styled.span color="text.dimmed" display="inline-flex" aria-label="to">
            <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
          </styled.span>
          <Swatch fill={targetFill} />
          {edge.target.title}
        </styled.h1>
        {edge.label && <styled.div textStyle="control" marginTop="1">{edge.label}</styled.div>}
      </styled.header>

      <Section display="flex" flexWrap="wrap" gap="2">
        {relationships.length > 0 && (
          <OutlineButton onClick={() => diagram.openRelationshipDetails(edge.id)}>
            Browse relationships
          </OutlineButton>
        )}
        {navigateTo && navigateTo.id !== viewId && (
          <OutlineButton onClick={() => navigateToView(navigateTo.id)}>
            Open {navigateTo.titleOrUntitled}
          </OutlineButton>
        )}
      </Section>

      {direct.length > 0 && (
        <Section>
          {nested.length > 0 && <SectionTitle>Direct</SectionTitle>}
          <RelationshipList relationships={direct} nested={false} />
        </Section>
      )}
      {nested.length > 0 && (
        <Section>
          <SectionTitle>Resolved from nested</SectionTitle>
          <RelationshipList relationships={nested} nested />
        </Section>
      )}
    </DockBody>
  )
}

function RelationshipList({ relationships, nested }: {
  relationships: ReadonlyArray<LikeC4Model.AnyRelation>
  nested: boolean
}) {
  return (
    <styled.ul listStyle="none" margin="0" padding="0" display="flex" flexDirection="column">
      {relationships.map(r => <RelationshipItem key={r.id} relationship={r} nested={nested} />)}
    </styled.ul>
  )
}

/**
 * One relationship: what it says, its endpoints when they are nested in those of the edge,
 * what it is, its description, tags and links
 */
function RelationshipItem({ relationship: r, nested }: { relationship: LikeC4Model.AnyRelation; nested: boolean }) {
  const refActions = useInspectorRefActions()
  const facts = [r.kind, r.technology].filter(Boolean)
  return (
    <styled.li
      display="flex"
      flexDirection="column"
      gap="1.5"
      paddingBlock="3"
      css={{
        '&:not(:first-child)': { borderTop: 'subtle' },
        '&:first-child': { paddingTop: '1' },
      }}
    >
      <styled.div textStyle="control" fontWeight="medium" color={r.title ? 'text' : 'text.dimmed'}>
        {r.title ?? 'Untitled'}
      </styled.div>
      {nested && (
        <styled.div textStyle="caption" color="text.dimmed" overflowWrap="anywhere">
          {r.source.title} → {r.target.title}
        </styled.div>
      )}
      {facts.length > 0 && <styled.div textStyle="caption" color="text.dimmed">{facts.join(' · ')}</styled.div>}
      {r.description.nonEmpty && <MarkdownWithRefs value={r.description} refActions={refActions} />}
      <Tags tags={r.tags} marginTop="0.5" />
      {r.links.length > 0 && (
        <styled.div display="flex" flexWrap="wrap" gap="1.5" marginTop="0.5">
          {r.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
        </styled.div>
      )}
    </styled.li>
  )
}
