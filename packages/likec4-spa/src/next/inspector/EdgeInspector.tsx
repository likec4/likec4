import type { LikeC4Model } from '@likec4/core/model'
import type { EdgeId, ViewId } from '@likec4/core/types'
import type { MouseEvent, ReactNode } from 'react'
import type { ElementLook } from '../elements/element-look'
import { MarkdownWithRefs, useDiagram, useLikeC4Model, useLikeC4Styles } from '@likec4/diagram'
import { HStack, styled, Txt, UnstyledButton, VStack } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { Alert } from '@mantine/core'
import { IconArrowRight, IconCornerDownRight } from '@tabler/icons-react'
import { partition } from 'remeda'
import { ElementLabel } from '../elements/ElementLabel'
import { RelationshipEnds } from '../elements/RelationshipLabel'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useNavigateToView } from '../state/navigation'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { DockBody } from '../ui/dock'
import { Section } from '../ui/sections'
import { type Endpoint, endpointElement, isNodeDirectEndpoint } from './edge-endpoints'
import { LinkButton } from './LinkButton'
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
  // with a model diff selected, of its compare view: with the relationships it adds
  const edge = useLikeC4Model().findView(viewId)?.findEdge(edgeId)
  if (!edge) {
    return <ViewInspector viewId={viewId} />
  }
  const relationships = [...edge.relationships()]
  const [direct, nested] = partition(
    relationships,
    r => isNodeDirectEndpoint(edge.source, r.source) && isNodeDirectEndpoint(edge.target, r.target),
  )
  // A step of a dynamic view, or a relationship retitled in the view, says something of its own
  const label = edge.label && oneLine(edge.label)
  const ownLabel = label !== '[...]' && !relationships.some(r => r.title && oneLine(r.title) === label) ? label : null
  const end = ({ title, shape, color }: typeof edge.source) => ({
    title,
    look: { shape, fill: styles.colors(color).elements.fill },
  })
  const navigateTo = edge.navigateTo

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header marginBottom="4">
        {/* only this line is beside the buttons of the inspector, the title is under them */}
        <styled.div textStyle="caption" color="text.dimmed" paddingInlineEnd="[var(--inspector-actions, 32px)]">
          {edgeCaption(edge, relationships.length)}
        </styled.div>
        <styled.h1 margin="0" marginTop="1" textStyle="sectionTitle" color="text.heading">
          <RelationshipEnds source={end(edge.source)} target={end(edge.target)} />
        </styled.h1>
        {ownLabel && <styled.div textStyle="control" marginTop="1">{ownLabel}</styled.div>}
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
      {relationships.length === 0 && (
        <Alert variant="light" color="gray">
          Not based on a relationship of the model
        </Alert>
      )}
      {relationships.length > 0 && (
        <Section>
          <styled.h2
            margin="0"
            marginBottom="1.5"
            display="flex"
            alignItems="center"
            justifyContent="space-between"
            gap="2"
            minHeight="[24px]"
            textStyle="control"
            fontWeight="medium"
            color="text.heading"
          >
            Included relationships
          </styled.h2>
          <styled.ul listStyle="none" margin="0" padding="0" display="flex" flexDirection="column">
            {direct.map(r => <RelationshipItem key={r.id} relationship={r} resolvedAs="direct" />)}
            {nested.map(r => (
              <NestedRelationshipItem
                key={r.id}
                relationship={r}
                source={edge.source}
                target={edge.target} />
            ))}
          </styled.ul>
        </Section>
      )}
    </DockBody>
  )
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

function edgeCaption(edge: { isStep(): boolean }, relationships: number): string {
  switch (true) {
    case relationships === 1:
      return 'Relationship'
    case relationships > 1:
      return `${relationships} relationships`
    case edge.isStep():
      return 'Step'
    default:
      return 'Connection'
  }
}

/**
 * One relationship: what it says, its endpoints when they are nested in those of the edge,
 * what it is, its description, tags and links
 */
function RelationshipItem({ relationship: r, resolvedAs, children }: {
  resolvedAs: string
  relationship: LikeC4Model.AnyRelation
  children?: ReactNode
}) {
  const refActions = useInspectorRefActions()
  return (
    <ListItem>
      <HStack gap="2" alignItems={'baseline'}>
        <Txt caption>{resolvedAs}</Txt>
        <Txt textStyle="control" fontSize={'md'} fw={'medium'}>
          {r.title || 'Untitled'}
        </Txt>
      </HStack>
      {r.description.nonEmpty && <MarkdownWithRefs value={r.description} refActions={refActions} />}
      {children}
      <Tags tags={r.tags} marginTop="0.5" />
      {r.technology && (
        <HStack gap="2" alignItems={'baseline'}>
          <Txt caption>Technology</Txt>
          <Txt textStyle="control" fontSize={'md'} fw={'medium'}>
            {r.technology}
          </Txt>
        </HStack>
      )}
      {r.kind && (
        <HStack gap="2" alignItems={'baseline'}>
          <Txt caption>Kind</Txt>
          <Txt textStyle="control" fontSize={'md'} fw={'medium'}>
            {r.kind}
          </Txt>
        </HStack>
      )}
      {r.links.length > 0 && (
        <styled.div display="flex" flexWrap="wrap" gap="1.5" marginTop="0.5">
          {r.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
        </styled.div>
      )}
    </ListItem>
  )
}

/** A relationship between elements nested in the ends of the edge, in one of them or in both */
function NestedRelationshipItem({ relationship: r, source, target }: {
  relationship: LikeC4Model.AnyRelation
  source: LikeC4Model.Node
  target: LikeC4Model.Node
}) {
  let resolvedAs = 'between nested'
  let direction: 'direct' | 'to-nested' | 'from-nested' = 'direct'
  if (isNodeDirectEndpoint(source, r.source)) {
    resolvedAs = 'to nested'
    direction = 'to-nested'
  } else if (isNodeDirectEndpoint(target, r.target)) {
    resolvedAs = 'from nested'
    direction = 'from-nested'
  }
  return (
    <RelationshipItem relationship={r} resolvedAs={resolvedAs}>
      <styled.div
        display="grid"
        gridTemplateColumns="[minmax(0, max-content) auto minmax(0, max-content)]"
        justifyContent="start"
        alignItems="center"
        columnGap="1.5">
        <NestedRelationshipEndpoint endpoint={r.source} node={source} />
        <ArrowIcon direction={direction} />
        <NestedRelationshipEndpoint endpoint={r.target} node={target} />
      </styled.div>
    </RelationshipItem>
  )
}

const ArrowIcon = styled('span', {
  base: {
    color: 'text.dimmed',
    display: 'inline-flex',
    alignSelf: 'center',
    transformOrigin: 'center',
  },
  variants: {
    'direction': {
      'direct': {
        alignSelf: 'last baseline',
      },
      'from-nested': {
        alignSelf: 'last baseline',
        transform: 'translateY(-3px) rotate(-30deg)',
      },
      'to-nested': {
        transform: 'translateY(3px) rotate(30deg)',
      },
    },
  },
}, {
  defaultProps: {
    'aria-label': 'to',
    style: {
      width: 16,
      height: 16,
    },
    children: <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />,
  },
})

const ListItem = styled('li', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2.5',
    paddingTop: '3',
    paddingBottom: '5',
    marginInline: '-2',
    paddingInline: '3',
    _hover: {
      backgroundColor: 'surface.hover',
    },
    '&:first-child': { paddingTop: '2' },
    '&:not(:first-child)': { borderTop: 'subtle' },
  },
}, {
  // for `_groupHover` of the names in it
  defaultProps: { className: 'group' },
})

function NestedRelationshipEndpoint({ endpoint, node }: { endpoint: Endpoint; node: LikeC4Model.Node }) {
  if (isNodeDirectEndpoint(node, endpoint)) {
    return <EndpointName endpoint={endpoint} title={node.title} look={nodeLook(node)} />
  }
  return (
    <VStack gap={'0'}>
      <Txt caption title={node.title}>{node.title}</Txt>
      <HStack gap={'0'}>
        <styled.span color="text.dimmed" display="inline-flex" opacity={'0.8'}>
          <IconCornerDownRight size={12} stroke={2} aria-hidden="true" />
        </styled.span>
        <EndpointName endpoint={endpoint} title={endpoint.title} look={endpointLook(endpoint)} />
      </HStack>
    </VStack>
  )
}

/** Name of an end: a button that shows its element in the inspector. A deployment node has none, its name is a text */
function EndpointName({ endpoint, title, look }: { endpoint: Endpoint; title: string; look: ElementLook }) {
  const tab = useTab()
  const fqn = endpointElement(endpoint)
  const label = (
    <ElementLabel look={look}>
      <styled.span truncate title={title}>{title}</styled.span>
    </ElementLabel>
  )
  if (!fqn) {
    return (
      <styled.span minWidth="0" paddingInline="1" textStyle="control" fontWeight="medium" color="text.dimmed">
        {label}
      </styled.span>
    )
  }
  return (
    <UnstyledButton
      type="button"
      onClick={(e: MouseEvent) => {
        e.stopPropagation()
        tab.send({ type: 'inspector.show', subject: { type: 'element', fqn } })
      }}
      minWidth="0"
      maxWidth="full"
      paddingInline="1"
      rounded="sm"
      textStyle="control"
      fontWeight="medium"
      color={{
        base: 'text.dimmed',
        _groupHover: 'control.text',
        _hover: 'control.text.hover',
      }}
      backgroundColor={{
        base: 'transparent',
        _hover: 'control.hover',
      }}
    >
      {label}
    </UnstyledButton>
  )
}

function nodeLook(node: LikeC4Model.Node): ElementLook {
  return {
    fill: node.$model.$styles.colors(node.color).elements.fill,
    shape: node.shape,
  }
}

function endpointLook(endpoint: Endpoint): ElementLook {
  const model = endpoint.$model
  return {
    fill: model.$styles.colors(endpoint.color).elements.fill,
    shape: endpoint.shape,
  }
}
