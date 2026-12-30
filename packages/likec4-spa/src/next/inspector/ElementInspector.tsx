import type { LikeC4Model } from '@likec4/core/model'
import type { DeploymentFqn, Fqn } from '@likec4/core/types'
import { compareNatural } from '@likec4/core/utils'
import { MarkdownWithRefs, METADATA_SEARCH_PREFIX, useDiagram, useLikeC4Model, ViewIcon } from '@likec4/diagram'
import { isWebUrl } from '@likec4/diagram/custom'
import { HStack, styled, VStack, Wrap } from '@likec4/styles/jsx'
import { Collapse } from '@mantine/core'
import { type ReactNode, Fragment, useId, useState } from 'react'
import { entries } from 'remeda'
import { type ElementLook, useElementLook } from '../elements/element-look'
import { ElementRowLabel } from '../elements/ElementLabel'
import { ElementMark } from '../elements/ElementMark'
import { RelationshipRowLabel } from '../elements/RelationshipLabel'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { viewSearch } from '../state/navigation'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { useShellActions } from '../state/useShellActions'
import { InlineButton, RecipeButton } from '../ui/buttons'
import { StickyHead } from '../ui/dock'
import { RowButton, RowLink, RowList, RowMeta, RowText } from '../ui/rows'
import { Fact, FactList, FactText } from '../ui/sections'
import { Hidden } from '../ui/visible-or-hidden'
import { DeployedTo } from './DeployedTo'
import { ElementStyle } from './ElementStyle'
import {
  type EditableNode,
  type ViewOfElement,
  useEditableDeploymentNode,
  useEditableNode,
  useViewsOfElement,
} from './hooks'
import { Identifier, InspectorBody, InspectorDescription, InspectorHead, InspectorOverview } from './InspectorHead'
import { KindValue } from './KindValue'
import { LinkButton } from './LinkButton'
import { Parents } from './Parents'
import { type InspectorSection, SectionTabs } from './SectionTabs'

/** How many relationships a list shows before "show more" */
const RELATIONSHIPS_LIMIT = 8

/**
 * Inspector of the selected element: what it is, what it is about, what it relates to, where it is shown.
 * Links to other elements go through the tab (its inspector history), links to views through the URL.
 *
 * Expanded it takes the place of the diagram: the same sections, laid out for the width, with the actions
 * on the element in its head.
 */
export function ElementInspector({ fqn, expanded = false }: {
  fqn: Fqn
  /** The inspector is expanded on the element (see `ExpandedElement`) */
  expanded?: boolean
}) {
  // not the model of the project: with a model diff selected, the elements it adds are here too
  const model = useLikeC4Model()
  const show = useShowElement()
  const look = useElementLook()
  const views = useViewsOfElement(fqn, model)
  const element = model.findElement(fqn)
  if (!element) {
    return null
  }

  // with one section there is nothing to switch
  const sections = expanded ? sectionsOf(element, views.length) : []
  const hasTabs = sections.length > 1
  const technologies = element.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []

  return (
    <InspectorBody expanded={expanded}>
      {/* what the element is stays in sight while the rest scrolls under it (a child of the body, to stick) */}
      <StickyHead divided={hasTabs}>
        {/* where the page is: the parents lead up */}
        {expanded && <Parents parents={[...element.ancestors()].reverse()} onShow={show} />}
        <InspectorHead
          caption="Element"
          mark={<ElementMark element={element} fill={look(element).fill} />}
          title={element.title}
          identifier={<Identifier>{element.id}</Identifier>}
          expanded={expanded}
        >
          <ExpandedActions element={element} />
        </InspectorHead>
        {hasTabs && <SectionTabs sections={sections} />}
      </StickyHead>
      <SectionOverview element={element} technologies={technologies} expanded={expanded} />

      <Hidden when={expanded}>
        <SectionEditStyles fqn={fqn} />
      </Hidden>

      {/* what the element is: its metadata; below the line, its place in the model */}
      <SectionMetadata element={element} />

      <SectionNestedElements element={element} wide={expanded} />

      <SectionViews fqn={fqn} views={views} />

      <SectionDeployedTo element={element} />

      {/* the longest list comes last, as in the inspector of an instance */}
      <SectionRelationships element={element} wide={expanded} />
    </InspectorBody>
  )
}

/**
 * The tabs of the expanded inspector: the sections the element has, in the order of the page.
 * The overview is the facts, the description, the links and the metadata: what the element is by itself
 */
function sectionsOf(element: LikeC4Model.Element, views: number): InspectorSection[] {
  return [
    { id: 'overview', label: 'Overview' },
    ...[
      { id: 'nested', label: 'Nested elements', count: [...element.children()].length },
      { id: 'views', label: 'Views', count: views },
      { id: 'deployments', label: 'Deployments', count: [...element.deployments()].length },
      {
        id: 'relationships',
        label: 'Relationships',
        count: [...element.incoming()].length + [...element.outgoing()].length,
      },
    ].filter(s => s.count > 0),
  ]
}

/**
 * What the expanded inspector offers on its element: its relationships as a graph, and its own view.
 * The view takes the tab, so the inspector collapses
 */
function ExpandedActions({ element }: { element: LikeC4Model.Element }) {
  const tab = useTab()
  const diagram = useDiagram()
  const ownView = element.defaultView
  return (
    <HStack gap="2" flex="none">
      <RecipeButton
        // a button in its frame, also where it is the only action (an element with no view of its own)
        variant="outline"
        // every relationship of the model, not only those of the view under the inspector
        onClick={() => diagram.openRelationshipsBrowser(element.id, 'global')}
      >
        Relationship graph
      </RecipeButton>
      {ownView && (
        <RecipeButton
          variant="accent"
          // the URL of a view has no element: the inspector collapses, also over this very view
          onClick={() => tab.send({ type: 'diagram.navigateTo', viewId: ownView.id })}
        >
          Open view “{ownView.titleOrId}”
        </RecipeButton>
      )}
    </HStack>
  )
}

/** Shows another element in the inspector, through the history of the tab */
function useShowElement() {
  const tab = useTab()
  return (target: LikeC4Model.Element) => {
    tab.send({ type: 'inspector.show', subject: { type: 'element', fqn: target.id } })
  }
}

/**
 * Content behind a button: "Show {what}" while collapsed, "Hide {what}" while expanded
 */
export function CollapsibleSection(
  { children, what, defaultExpanded = false }: {
    children: ReactNode
    what: string
    defaultExpanded?: boolean
  },
) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const contentId = useId()
  return (
    <div>
      <RecipeButton
        variant="sunken"
        size="sm"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? `Hide ${what}` : `Show ${what}`}
      </RecipeButton>
      <Collapse expanded={expanded} keepMountedMode="activity" keepMounted>
        <div id={contentId}>{children}</div>
      </Collapse>
    </div>
  )
}

/**
 * The facts of the element (its kind first), its description and its links
 */
function SectionOverview({ element, technologies, expanded }: {
  element: LikeC4Model.Element
  technologies: ReadonlyArray<string>
  expanded: boolean
}) {
  const refActions = useInspectorRefActions()
  return (
    <InspectorOverview
      aside={element.links.length > 0 && <SectionLinks element={element} />}
      facts={
        <FactList rowGap="2.5">
          <Fact label="kind">
            <KindValue kind={element.kind} />
          </Fact>
          {/* a page says what the element has not, too (`empty`); a dock leaves it out */}
          {(expanded || technologies.length > 0) && (
            <Fact label="technology">
              {technologies.length > 0 && <FactText>{technologies.join(', ')}</FactText>}
            </Fact>
          )}
          {(expanded || element.tags.length > 0) && (
            <Fact label="tags">
              {element.tags.length > 0 && <Tags tags={element.tags} marginTop="0" />}
            </Fact>
          )}
        </FactList>
      }
    >
      {(element.hasSummary || element.description.nonEmpty) && (
        <InspectorDescription expanded={expanded}>
          <VStack gap="2">
            {element.hasSummary && <MarkdownWithRefs value={element.summary} refActions={refActions} />}
            {element.description.nonEmpty && (
              // the summary tells the gist: the full description is a click away
              element.hasSummary
                ? (
                  <CollapsibleSection what="description">
                    <MarkdownWithRefs value={element.description} refActions={refActions} />
                  </CollapsibleSection>
                )
                : <MarkdownWithRefs value={element.description} refActions={refActions} />
            )}
          </VStack>
        </InspectorDescription>
      )}
    </InspectorOverview>
  )
}

function SectionLinks({ element }: { element: LikeC4Model.Element }) {
  return (
    <TitledSection title="Links" count={element.links.length}>
      <Wrap gap="1.5">
        {element.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
      </Wrap>
    </TitledSection>
  )
}

export function SectionRelationships({ element, wide, title = 'Relationships' }: {
  element: LikeC4Model.Element
  /** Incoming beside outgoing, where they fit */
  wide: boolean
  title?: string
}) {
  const diagram = useDiagram()
  const show = useShowElement()
  const look = useElementLook()
  const incoming = [...element.incoming()]
  const outgoing = [...element.outgoing()]

  if (incoming.length === 0 && outgoing.length === 0) {
    return null
  }

  return (
    <TitledSection
      id="relationships"
      divided
      title={title}
      count={incoming.length + outgoing.length}
      action={
        <RecipeButton
          variant="outline"
          size="sm"
          aria-label="Browse relationships"
          // the section lists the relationships of the model, not only those of the view
          onClick={() => diagram.openRelationshipsBrowser(element.id, 'global')}
        >
          Browse
        </RecipeButton>
      }>
      <styled.div
        display="grid"
        gap="3"
        {...wide && {
          gridTemplateColumns: '[repeat(auto-fit, minmax(300px, 1fr))]',
          columnGap: '8',
          alignItems: 'start',
          // side by side the lists start on one line
          css: { '& > *': { marginTop: '0' } },
        }}
      >
        <Relationships
          key={`incoming-${element.id}`}
          title={`Incoming · ${incoming.length}`}
          element={element}
          relationships={incoming}
          direction="incoming"
          look={look}
          onShow={show} />
        <Relationships
          key={`outgoing-${element.id}`}
          title={`Outgoing · ${outgoing.length}`}
          element={element}
          relationships={outgoing}
          direction="outgoing"
          look={look}
          onShow={show} />
      </styled.div>
    </TitledSection>
  )
}

function SectionNestedElements({ element, wide }: {
  element: LikeC4Model.Element
  /** In columns, where they fit */
  wide: boolean
}) {
  const show = useShowElement()
  const look = useElementLook()
  const children = [...element.children()]

  if (children.length === 0) {
    return null
  }

  return (
    <TitledSection id="nested" divided title="Nested elements" count={children.length}>
      <RowList
        {...wide && {
          display: 'grid',
          gridTemplateColumns: '[repeat(auto-fill, minmax(260px, 1fr))]',
          columnGap: '2',
        }}
      >
        {children.map(child => (
          <ElementRow key={child.id} element={child} look={look(child)} onClick={() => show(child)} />
        ))}
      </RowList>
    </TitledSection>
  )
}

/** The views that show the element */
export function SectionViews({ fqn, views }: { fqn: Fqn; views: ReadonlyArray<ViewOfElement> }) {
  const tab = useTab()

  if (views.length === 0) {
    return null
  }

  return (
    <TitledSection id="views" divided title="Views" count={views.length}>
      <RowList>
        {views.map(v => (
          <RowLink
            key={v.id}
            from="/project/$projectId"
            to="./next/$viewId/"
            params={{ viewId: v.id }}
            onClick={e => {
              // only left mouse button
              if (e.button !== 0) {
                return
              }
              e.preventDefault()
              // with a modifier the link opens in a new tab
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                tab.send({ type: 'diagram.navigateTo', viewId: v.id, newTab: true })
                return
              }
              tab.send({ type: 'element.reveal', fqn, viewId: v.id })
            }}
            search={viewSearch}>
            <ViewIcon view={v} colored size={15} />
            <RowText flex="1">
              <span>{v.title}</span>
            </RowText>
            {v.isOwn && <RowMeta>of this element</RowMeta>}
          </RowLink>
        ))}
      </RowList>
    </TitledSection>
  )
}

/**
 * Where the element is deployed: each of its instances as the node that holds it. An instance shows in the inspector
 * from that node, the nodes above it in the path show themselves
 */
function SectionDeployedTo({ element }: { element: LikeC4Model.Element }) {
  const tab = useTab()
  const instances = [...element.deployments()]

  if (instances.length === 0) {
    return null
  }

  return (
    <TitledSection id="deployments" divided title="Deployed to" count={instances.length}>
      <Wrap gap="1.5">
        {instances.map(instance => (
          <DeployedTo
            key={instance.id}
            of={instance}
            // the node that holds the instance stands for it here, the nodes above show themselves
            onShow={node =>
              tab.send({
                type: 'inspector.show',
                subject: node.id === instance.parent.id
                  ? { type: 'instance', fqn: instance.id }
                  : { type: 'deploymentNode', fqn: node.id },
              })}
          />
        ))}
      </Wrap>
    </TitledSection>
  )
}

/** While the diagram is edited, the style of the element in the view (the node toolbar of the diagram) */
function SectionEditStyles({ fqn }: { fqn: Fqn }) {
  return <SectionStyleOf node={useEditableNode(fqn)} />
}

/**
 * While the diagram is edited, the style of the deployment node or the deployed instance in the view:
 * in a deployment view a style rule takes what is deployed, not its element
 */
export function SectionEditDeploymentStyles({ fqn }: { fqn: DeploymentFqn }) {
  return <SectionStyleOf node={useEditableDeploymentNode(fqn)} />
}

function SectionStyleOf({ node }: { node: EditableNode | null }) {
  if (!node) {
    return null
  }

  return (
    <TitledSection title="Style in this view">
      <ElementStyle key={node.id} node={node} />
    </TitledSection>
  )
}

function SectionMetadata({ element }: { element: LikeC4Model.Element }) {
  const metadata = entries(element.metadata).sort(([a], [b]) => compareNatural(a, b))

  if (metadata.length === 0) {
    return null
  }

  return (
    <TitledSection title="Metadata" count={metadata.length}>
      <Metadata metadata={metadata} />
    </TitledSection>
  )
}

/**
 * A section of the element inspector: its title, with the count on the right, and an action before it.
 * The sections about the element's place in the model (relationships, nested, views) have a line above.
 */
export function TitledSection(
  { id, title, count, action, divided = false, children }: {
    /** For the tabs of the expanded inspector to find it, see `SectionTabs` */
    id?: string
    title: string
    count?: number
    action?: ReactNode
    divided?: boolean
    children: ReactNode
  },
) {
  return (
    <styled.section
      data-section={id}
      marginTop="5"
      paddingTop={divided ? '4' : undefined}
      borderTopWidth={divided ? 'default' : undefined}
      borderTopStyle={divided ? 'solid' : undefined}
      borderTopColor={divided ? 'border.subtle' : undefined}
    >
      <HStack gap="2" marginBottom="1.5" minHeight="[24px]">
        <styled.h2 margin="0" flex="1" textStyle="control" fontWeight="medium" color="text.heading">
          {title}
        </styled.h2>
        {action}
        {count !== undefined && <styled.span textStyle="count">{count}</styled.span>}
      </HStack>
      {children}
    </styled.section>
  )
}

/** Values of a metadata entry: a list, or a text with a value per line (as the search splits them) */
function metadataValues(value: string | ReadonlyArray<string>): string[] {
  const list = typeof value === 'string' ? value.split('\n') : [...value]
  return list.map(v => v.trim()).filter(Boolean)
}

/** Metadata of the element: each value opens the search, filtered by it; a web address is a link */
export function Metadata({ metadata }: { metadata: ReadonlyArray<[string, string | ReadonlyArray<string>]> }) {
  const { openSearch } = useShellActions()
  return (
    <FactList>
      {metadata.map(([key, value]) => (
        <Fragment key={key}>
          <styled.dt textStyle="caption" truncate title={key}>{key}</styled.dt>
          <Wrap as="dd" align="baseline" gap="0" textStyle="control">
            {metadataValues(value).map((v, i, all) => (
              <Fragment key={v}>
                {isWebUrl(v)
                  ? (
                    <styled.span minWidth="0" maxWidth="100%" marginInlineEnd="1.5" marginBottom="1">
                      <LinkButton link={{ url: v }} />
                    </styled.span>
                  )
                  : (
                    <>
                      <InlineButton
                        type="button"
                        display="inline"
                        textAlign="left"
                        overflowWrap="anywhere"
                        title={`Find everything with ${key} ${v}`}
                        onClick={() => openSearch({ request: `${METADATA_SEARCH_PREFIX}${key}=${v}` })}
                      >
                        {v}
                      </InlineButton>
                      {i < all.length - 1 && <styled.span aria-hidden="true" marginInlineEnd="1.5">,</styled.span>}
                    </>
                  )}
              </Fragment>
            ))}
          </Wrap>
        </Fragment>
      ))}
    </FactList>
  )
}

/** Row of another element: shows it in the inspector */
function ElementRow(
  { element, look, onClick }: { element: LikeC4Model.Element; look: ElementLook; onClick: () => void },
) {
  const meta = [element.kind, element.technology].filter(Boolean).join(' · ')
  return (
    <RowButton alignItems="flex-start" onClick={onClick}>
      <ElementRowLabel look={look} name={element.title} caption={meta} />
    </RowButton>
  )
}

/**
 * Relationships of the element in one direction, as rows of the element on the other side.
 * A relationship of a nested element names it, the title and technology of the relationship follow.
 */
function Relationships({
  title,
  element,
  relationships,
  direction,
  look,
  onShow,
}: {
  title: string
  element: LikeC4Model.Element
  relationships: ReadonlyArray<LikeC4Model.Relationship>
  direction: 'incoming' | 'outgoing'
  look: (element: LikeC4Model.Element) => ElementLook
  onShow: (element: LikeC4Model.Element) => void
}) {
  const [expanded, setExpanded] = useState(false)
  if (relationships.length === 0) {
    return null
  }
  const shown = expanded ? relationships : relationships.slice(0, RELATIONSHIPS_LIMIT)
  const hidden = relationships.length - shown.length

  return (
    <RowList marginTop="1.5" _first={{ marginTop: '0' }}>
      <styled.h3 margin="0" paddingInline="2" textStyle="caption" color="text.dimmed">{title}</styled.h3>
      {shown.map(relation => (
        <RowButton
          key={relation.id}
          alignItems="flex-start"
          onClick={() => onShow(direction === 'incoming' ? relation.source : relation.target)}
        >
          <RelationshipRowLabel element={element} relation={relation} direction={direction} look={look} />
        </RowButton>
      ))}
      {hidden > 0 && (
        <RowButton color="text.dimmed" onClick={() => setExpanded(true)}>
          <span>Show {hidden} more</span>
        </RowButton>
      )}
    </RowList>
  )
}
