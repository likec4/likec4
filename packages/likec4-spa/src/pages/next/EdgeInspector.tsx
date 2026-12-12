import type { LikeC4Model } from '@likec4/core/model'
import type { EdgeId, ViewId } from '@likec4/core/types'
import { MarkdownWithRefs, useDiagram, useLikeC4Styles } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconArrowRight } from '@tabler/icons-react'
import { partition } from 'remeda'
import { useProjectModel } from '../../hooks'
import { Swatch, Tags, useInspectorRefActions, ViewInspector } from './Inspector'
import { LinkButton } from './LinkButton'
import { useNavigateToView } from './shell.context'
import { DockBody, Section, SectionTitle } from './ui'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

/**
 * Inspector of an edge of the view: its endpoints and the relationships it stands for, those between
 * the endpoints themselves first, then those resolved from their nested elements.
 * In place of the popover of the diagram. An edge the view no longer has shows the view.
 */
export function EdgeInspector({ viewId, edgeId }: { viewId: ViewId; edgeId: EdgeId }) {
  const diagram = useDiagram()
  const styles = useLikeC4Styles()
  const navigateToView = useNavigateToView()
  const edge = useProjectModel().findView(viewId)?.findEdge(edgeId)
  if (!edge) {
    return <ViewInspector viewId={viewId} />
  }
  const relationships = [...edge.relationships()]
  const [direct, nested] = partition(
    relationships,
    r => r.source.id === edge.source.id && r.target.id === edge.target.id,
  )
  const fill = styles.colors(edge.source.color).elements.fill
  const targetFill = styles.colors(edge.target.color).elements.fill
  const navigateTo = edge.navigateTo

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header paddingInlineEnd="8" marginBottom="4">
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
        <RecipeButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => diagram.openRelationshipDetails(edge.id)}>
          Browse relationships
        </RecipeButton>
        {navigateTo && navigateTo.id !== viewId && (
          <RecipeButton type="button" variant="outline" size="sm" onClick={() => navigateToView(navigateTo.id)}>
            Open {navigateTo.titleOrUntitled}
          </RecipeButton>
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
        '&:not(:first-child)': { borderTop: '[1px solid {colors.border.subtle}]' },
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
      {r.tags.length > 0 && <Tags tags={r.tags} marginTop="0.5" />}
      {r.links.length > 0 && (
        <styled.div display="flex" flexWrap="wrap" gap="1.5" marginTop="0.5">
          {r.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
        </styled.div>
      )}
    </styled.li>
  )
}
