import type { LikeC4Model } from '@likec4/core/model'
import type { EdgeId, ViewId } from '@likec4/core/types'
import type { SystemProperties } from '@likec4/styles/types'
import type { ElementLook } from '../elements/element-look'
import { MarkdownWithRefs, useDiagram, useLikeC4Model, useLikeC4Styles, ViewIcon } from '@likec4/diagram'
import { HStack, styled, Txt, UnstyledButton, VStack } from '@likec4/styles/jsx'
import { vstack } from '@likec4/styles/patterns'
import { button } from '@likec4/styles/recipes'
import { type DataListItemLabelProps, type DataListItemProps, Alert, DataList } from '@mantine/core'
import { IconArrowRight, IconBorderCornerRounded } from '@tabler/icons-react'
import { useLinkProps } from '@tanstack/react-router'
import { type MouseEvent, Activity } from 'react'
import { isTruthy, partition } from 'remeda'
import { ElementLabel } from '../elements/ElementLabel'
import { RelationshipEnds } from '../elements/RelationshipLabel'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { DockBody } from '../ui/dock'
import { Section, SectionTitle } from '../ui/sections'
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
          <OutlineButton onClick={() => diagram.navigateTo(navigateTo.id)}>
            Open {navigateTo.titleOrUntitled}
          </OutlineButton>
        )}
      </Section>
      {relationships.length === 0 && (
        <Alert variant="light" color="pink">
          {edge.isStep()
            ? 'There are no relationships in the model that this step represents'
            : 'Edge does not reference any relationship in the model'}
        </Alert>
      )}
      {relationships.length > 0 && (
        <Section>
          <SectionTitle>Included relationships</SectionTitle>
          <styled.ul listStyle="none" margin="0" mt={'2'} padding="0" display="flex" flexDirection="column">
            {direct.map(r => (
              <RelationshipItem
                key={r.id}
                relationship={r}
                source={edge.source}
                target={edge.target}
                hideEndpoints={nested.length === 0} />
            ))}
            {nested.map(r => (
              <RelationshipItem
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
function RelationshipItem({ relationship: r, source, target, hideEndpoints = false }: {
  relationship: LikeC4Model.AnyRelation
  source: LikeC4Model.Node
  target: LikeC4Model.Node
  hideEndpoints?: boolean
}) {
  let direction: 'direct' | 'between nested' | 'to nested' | 'from nested'

  const isSourceDirect = isNodeDirectEndpoint(source, r.source)
  const isTargetDirect = isNodeDirectEndpoint(target, r.target)
  switch (true) {
    case isSourceDirect && isTargetDirect: {
      direction = 'direct'
      break
    }
    case isSourceDirect: {
      direction = 'to nested'
      break
    }
    case isTargetDirect: {
      direction = 'from nested'
      break
    }
    default: {
      direction = 'between nested'
      break
    }
  }
  const refActions = useInspectorRefActions()
  return (
    <ListItem>
      <HStack flexWrap={'nowrap'} gap={'1'} marginInlineStart={'-4'}>
        <styled.span display={'inline-flex'} color={'text.dimmed'} style={{ flex: '0 0 12px' }}>
          <IconArrowRight
            size={12}
            stroke={3}
            aria-hidden="true"
          />
        </styled.span>
        <Txt textStyle="control" fontSize={'md'} fw={'medium'} flex={'1'}>
          {r.title || 'Untitled'}
        </Txt>
      </HStack>
      <DataList
        orientation="horizontal"
        gap={'xs'}
        labelWidth={65}>
        <Activity mode={hideEndpoints ? 'hidden' : 'visible'}>
          <VerticalDataListItem label={direction}>
            <RelationshipEndpoints relationship={r} source={source} target={target} direction={direction} />
          </VerticalDataListItem>
        </Activity>

        <DataListItem
          label="technology"
          value={r.technology && (
            <Txt textStyle="control" fontSize={'md'} fw={'medium'}>
              {r.technology}
            </Txt>
          )} />

        <DataListItem
          label="kind"
          value={r.kind && (
            <Txt textStyle="control" fontSize={'md'} fw={'medium'}>
              {r.kind}
            </Txt>
          )} />

        {r.navigateTo && (
          <DataListItem
            label="navigate"
            style={{
              alignItems: 'flex-start',
            }}
            value={<NavigateTo view={r.navigateTo} />} />
        )}

        {r.description.nonEmpty && (
          <VerticalDataListItem label={'description'}>
            <MarkdownWithRefs value={r.description} refActions={refActions} style={{ marginBottom: 8 }} />
          </VerticalDataListItem>
        )}

        <DataListItem
          label="tags"
          value={r.tags.length > 0 && <Tags tags={r.tags} marginTop={'0'} />}
        />
      </DataList>
      {r.links.length > 0 && (
        <styled.div display="flex" flexWrap="wrap" gap="1.5" marginTop="0.5">
          {r.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
        </styled.div>
      )}
    </ListItem>
  )
}

function DataListItem({
  label,
  value,
  labelProps,
  ...props
}: Omit<DataListItemProps, 'label' | 'children' | 'value'> & {
  label: string
  value: React.ReactNode
  labelProps?: DataListItemLabelProps
}) {
  return (
    <DataList.Item {...props}>
      <DataList.ItemLabel {...labelProps}>
        <Txt caption lh="1">{label}</Txt>
      </DataList.ItemLabel>
      <DataList.ItemValue>
        {isTruthy(value) ? value : <Txt size={'sm'} color={'text.non-essential'}>empty</Txt>}
      </DataList.ItemValue>
    </DataList.Item>
  )
}

function VerticalDataListItem({ label, gap = 'xs', children }: {
  label: string
  gap?: SystemProperties['gap']
  children: React.ReactNode
}) {
  return (
    <DataList.Item className={vstack({ gap })}>
      <Txt caption lh="1">{label}</Txt>
      {children}
    </DataList.Item>
  )
}

/** A relationship between elements nested in the ends of the edge, in one of them or in both */
function RelationshipEndpoints({ relationship: r, source, target, direction }: {
  direction: 'direct' | 'between nested' | 'to nested' | 'from nested'
  relationship: LikeC4Model.AnyRelation
  source: LikeC4Model.Node
  target: LikeC4Model.Node
}) {
  return (
    <styled.div
      display="grid"
      gridTemplateColumns="[minmax(0, max-content) auto minmax(0, max-content)]"
      justifyContent="start"
      alignItems="flex-start"
      columnGap="1.5">
      <RelationshipEndpoint endpoint={r.source} node={source} />
      <ArrowIcon direction={direction} />
      <RelationshipEndpoint endpoint={r.target} node={target} />
    </styled.div>
  )
}

const ArrowIcon = styled('span', {
  base: {
    color: 'text.dimmed',
    display: 'inline-flex',
    transformOrigin: 'center',
    opacity: '0.7',
    _groupHover: {
      opacity: '1',
    },
  },
  variants: {
    'direction': {
      'direct': {
        alignSelf: 'center',
      },
      'between nested': {
        alignSelf: 'flex-end',
      },
      'from nested': {
        alignSelf: 'center',
        transform: 'rotate(-30deg)',
      },
      'to nested': {
        alignSelf: 'center',
        transform: 'rotate(35deg)',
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
    children: <IconArrowRight size={16} stroke={1.8} aria-hidden="true" />,
  },
})

const ListItem = styled('li', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2',
    paddingTop: '3',
    paddingBottom: '6',
    marginInline: '-4',
    paddingInlineStart: '5',
    paddingInlineEnd: '2',
    borderTop: 'subtle',
    _hover: {
      backgroundColor: 'surface.hover',
    },
    _last: {
      borderBottom: 'subtle',
    },
  },
}, {
  // for `_groupHover` of the names in it
  defaultProps: { className: 'group' },
})

function RelationshipEndpoint({ endpoint, node }: { endpoint: Endpoint; node: LikeC4Model.Node }) {
  if (isNodeDirectEndpoint(node, endpoint)) {
    return <EndpointName endpoint={endpoint} title={node.title} look={nodeLook(node)} />
  }
  return (
    <VStack gap={'1'}>
      <Txt size={'xs'} dimmed title={node.title} lh="1">{node.title}</Txt>
      <HStack gap={'0.5'} alignItems={'flex-start'} flexWrap={'nowrap'} paddingLeft={'0.5'}>
        <styled.span
          color="text.non-essential"
          display="inline-flex"
          transformOrigin={'center'}
          style={{
            flex: '0 0 12px',
            transform: 'rotate(-90deg)',
          }}
        >
          <IconBorderCornerRounded size={12} stroke={2} aria-hidden="true" />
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
      paddingInlineEnd="1"
      rounded="xs"
      textStyle="control"
      fontWeight="medium"
      color={{
        base: 'text.dimmed',
        _groupHover: 'control.text',
        _hover: 'control.text.hover!',
      }}
      backgroundColor={{
        base: 'transparent',
        _hover: 'control.hover',
      }}
      _focus={{
        outline: 'outline',
      }}
      _hover={{
        outlineStyle: 'solid',
        outlineColor: 'control.hover',
        outlineWidth: 'extra',
      }}
    >
      {label}
    </UnstyledButton>
  )
}

function NavigateTo({ view }: { view: LikeC4Model.View }) {
  const tab = useTab()
  const props = useLinkProps({
    from: '/project/$projectId',
    to: './next/$viewId/',
    params: {
      viewId: view.id,
    },
    onClick: (e: MouseEvent) => {
      // with a modifier the browser follows the link
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return
      }
      e.preventDefault()
      tab.send({ type: 'diagram.navigateTo', viewId: view.id })
    },
  }) as {}
  return (
    <UnstyledButton
      as={'a'}
      display={'inline-flex'}
      alignItems="center"
      gap={'1'}
      minWidth="0"
      maxWidth="full"
      rounded="xs"
      fontWeight="medium"
      fontSize="md"
      color={{
        base: 'control.text',
        _hover: 'control.text.hover',
      }}
      backgroundColor={{
        base: 'transparent',
        _hover: 'control.hover',
      }}
      _focus={{
        outline: 'outline',
        outlineOffset: '0.5',
      }}
      _hover={{
        outlineStyle: 'solid',
        outlineColor: 'control.hover',
        outlineWidth: 'extra',
      }}
      {...props}
    >
      <ViewIcon view={view} colored size={16} />
      <span>
        {view.titleOrId}
      </span>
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
