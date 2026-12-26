import type { LikeC4Model } from '@likec4/core/model'
import type { Fqn } from '@likec4/core/types'
import { nameFromFqn } from '@likec4/core'
import { compareNatural } from '@likec4/core/utils'
import { MarkdownWithRefs, METADATA_SEARCH_PREFIX, useDiagram, useLikeC4Model, ViewIcon } from '@likec4/diagram'
import { type HTMLStyledProps, HStack, styled, VStack } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { Collapse } from '@mantine/core'
import { type ReactNode, Fragment, useId, useState } from 'react'
import { entries } from 'remeda'
import { type ElementLook, useElementLook } from '../elements/element-look'
import { ElementRowLabel } from '../elements/ElementLabel'
import { ElementMark } from '../elements/ElementMark'
import { RelationshipRowLabel } from '../elements/RelationshipLabel'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { useShellActions } from '../state/useShellActions'
import { RecipeButton } from '../ui/buttons'
import { DockBody, StickyHead } from '../ui/dock'
import { RowButton, RowLink, RowList, RowMeta, RowText } from '../ui/rows'
import { FactList } from '../ui/sections'
import { ElementStyle } from './ElementStyle'
import { useEditableNode, useViewsOfElement } from './hooks'
import { LinkButton } from './LinkButton'

/** How many relationships a list shows before "show more" */
const RELATIONSHIPS_LIMIT = 8

/**
 * Inspector of the selected element: what it is, what it is about, what it relates to, where it is shown.
 * Links to other elements go through the tab (its inspector history), links to views through the URL.
 */
export function ElementInspector({ fqn }: { fqn: Fqn }) {
  // not the model of the project: with a model diff selected, the elements it adds are here too
  const model = useLikeC4Model()
  const show = useShowElement()
  const look = useElementLook()
  const element = model.findElement(fqn)
  if (!element) {
    return null
  }

  const technologies = element.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []

  return (
    <DockBody padding="4" paddingTop="3">
      {/* what the element is stays in sight while the rest scrolls under it (a child of the body, to stick) */}
      <StickyHead>
        {/* the title leads, on the line of the back and close buttons, clear of them */}
        <styled.div
          display="flex"
          alignItems="center"
          gap="3"
          minHeight="[28px]"
          paddingInlineEnd="[var(--inspector-actions, 64px)]"
        >
          <ElementMark element={element} fill={look(element).fill} />
          <styled.div minWidth="0">
            <styled.h1 margin="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
              {element.title}
            </styled.h1>
            <styled.div textStyle="caption">{[element.kind, ...technologies].join(' · ')}</styled.div>
          </styled.div>
        </styled.div>
        {/* where the element is: the ancestors open in the inspector */}
        <FqnPath element={element} onShow={show} marginTop="2" />
      </StickyHead>
      <SectionDescription element={element} />

      <SectionEditStyles fqn={fqn} />

      {/* what the element is: links and metadata; below the line, its place in the model */}
      <SectionLinks element={element} />

      <SectionMetadata element={element} />

      <SectionRelationships element={element} />

      <SectionNestedElements element={element} />

      <SectionViews fqn={fqn} model={model} />
    </DockBody>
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
function CollapsibleSection(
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
        type="button"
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

function SectionDescription({ element }: { element: LikeC4Model.Element }) {
  const refActions = useInspectorRefActions()

  return (
    // as close to the head as before it stuck: its padding below is for the line
    <styled.div marginTop="-2">
      <Tags tags={element.tags} marginTop="3" />
      {(element.hasSummary || element.description.nonEmpty) && (
        <VStack gap="2" marginTop="3.5" style={{ fontSize: 15 }}>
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
      )}
    </styled.div>
  )
}

function SectionLinks({ element }: { element: LikeC4Model.Element }) {
  if (element.links.length === 0) {
    return null
  }

  return (
    <TitledSection title="Links" count={element.links.length}>
      <styled.div display="flex" flexWrap="wrap" gap="1.5">
        {element.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
      </styled.div>
    </TitledSection>
  )
}

function SectionRelationships({ element }: { element: LikeC4Model.Element }) {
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
      divided
      title="Relationships"
      count={incoming.length + outgoing.length}
      action={
        <RecipeButton
          type="button"
          variant="outline"
          size="sm"
          aria-label="Browse relationships"
          // the section lists the relationships of the model, not only those of the view
          onClick={() => diagram.openRelationshipsBrowser(element.id, 'global')}
        >
          Browse
        </RecipeButton>
      }>
      <styled.div display="flex" flexDirection="column" gap="3">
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

function SectionNestedElements({ element }: { element: LikeC4Model.Element }) {
  const show = useShowElement()
  const look = useElementLook()
  const children = [...element.children()]

  if (children.length === 0) {
    return null
  }

  return (
    <TitledSection divided title="Nested elements" count={children.length}>
      <RowList>
        {children.map(child => (
          <ElementRow key={child.id} element={child} look={look(child)} onClick={() => show(child)} />
        ))}
      </RowList>
    </TitledSection>
  )
}

function SectionViews({ fqn, model }: { fqn: Fqn; model: LikeC4Model.Layouted }) {
  const views = useViewsOfElement(fqn, model)
  const tab = useTab()

  if (views.length === 0) {
    return null
  }

  return (
    <TitledSection divided title="Views" count={views.length}>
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
            search>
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

/** While the diagram is edited, the style of the element in the view (the node toolbar of the diagram) */
function SectionEditStyles({ fqn }: { fqn: Fqn }) {
  const editableNode = useEditableNode(fqn)

  if (!editableNode) {
    return null
  }

  return (
    <TitledSection title="Style in this view">
      <ElementStyle key={editableNode.id} node={editableNode} />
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
function TitledSection(
  { title, count, action, divided = false, children }: {
    title: string
    count?: number
    action?: ReactNode
    divided?: boolean
    children: ReactNode
  },
) {
  return (
    <styled.section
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

const MetadataValue = styled('button', {
  base: unstyledButton.raw({
    display: 'inline',
    textStyle: 'control',
    textAlign: 'left',
    overflowWrap: 'anywhere',
    cursor: 'pointer',
    borderRadius: 'xs',
    marginInline: '-1',
    paddingInline: '1',
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

/** Metadata of the element: each value opens the search, filtered by it */
function Metadata({ metadata }: { metadata: ReadonlyArray<[string, string | ReadonlyArray<string>]> }) {
  const { openSearch } = useShellActions()
  return (
    <FactList>
      {metadata.map(([key, value]) => (
        <Fragment key={key}>
          <styled.dt textStyle="caption" truncate title={key}>{key}</styled.dt>
          <styled.dd display="flex" flexWrap="wrap" alignItems="baseline">
            {metadataValues(value).map((v, i, all) => (
              <Fragment key={v}>
                <MetadataValue
                  type="button"
                  title={`Find everything with ${key} ${v}`}
                  onClick={() => openSearch({ request: `${METADATA_SEARCH_PREFIX}${key}=${v}` })}
                >
                  {v}
                </MetadataValue>
                {i < all.length - 1 && <styled.span aria-hidden="true" marginInlineEnd="1.5">,</styled.span>}
              </Fragment>
            ))}
          </styled.dd>
        </Fragment>
      ))}
    </FactList>
  )
}

/**
 * The identifier of the element as a path: each ancestor in it, underlined with dots, shows that ancestor in the inspector
 */
function FqnPath(
  { element, onShow, ...props }:
    & { element: LikeC4Model.Element; onShow: (e: LikeC4Model.Element) => void }
    & HTMLStyledProps<'div'>,
) {
  const ancestors = [...element.ancestors()].reverse()
  return (
    <HStack
      aria-label="Identifier"
      textStyle="caption"
      fontFamily="mono"
      overflowWrap="anywhere"
      // long identifiers wrap by segments
      flexWrap="wrap"
      gap="0"
      {...props}
    >
      {ancestors.map(ancestor => (
        <Fragment key={ancestor.id}>
          <FqnSegment type="button" title={`Show ${ancestor.title}`} onClick={() => onShow(ancestor)}>
            {nameFromFqn(ancestor.id)}
          </FqnSegment>
          <styled.span aria-hidden="true" paddingInline="[1px]">.</styled.span>
        </Fragment>
      ))}
      <styled.span color="text">{nameFromFqn(element.id)}</styled.span>
    </HStack>
  )
}

const FqnSegment = styled('button', {
  base: unstyledButton.raw({
    display: 'inline',
    fontFamily: 'mono',
    color: 'text.dimmed',
    cursor: 'pointer',
    borderRadius: 'xs',
    // the ancestors are links, the element itself is not
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textDecorationColor: 'text.subtle',
    textUnderlineOffset: '[3px]',
    _hover: { color: 'text', textDecorationStyle: 'solid', textDecorationColor: 'currentColor' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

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
