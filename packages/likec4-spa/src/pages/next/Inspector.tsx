import type { LikeC4Model, LikeC4ViewModel } from '@likec4/core/model'
import type { Fqn, ViewId } from '@likec4/core/types'
import type { LayoutedViewDriftReason } from '@likec4/core/types'
import { nameFromFqn } from '@likec4/core'
import {
  type MarkdownRefActions,
  IconRenderer,
  MarkdownWithRefs,
  useDiagramCompareLayout,
  useLikeC4Styles,
  ViewIcon,
} from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type HTMLStyledProps, styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { button } from '@likec4/styles/recipes'
import { IconAlertTriangle, IconArrowRight, IconExternalLink, IconFolder } from '@tabler/icons-react'
import { Fragment, useMemo, useState } from 'react'
import { entries, sortBy } from 'remeda'
import { useProjectModel } from '../../hooks'
import { useNavigateToView } from './shell.context'
import { useTab } from './shell.ctx'
import { StartWalkthrough } from './StartWalkthrough'
import { DockBody, RowButton, RowCaption, RowLink, RowMeta, RowText, Section, SectionTitle } from './ui'
import { viewTitle } from './ViewsBrowser'

const Stat = styled('div', {
  base: {
    layerStyle: 'surface.sunken',
    borderRadius: 'sm',
    padding: '2',
  },
})

/** How many relationships a list shows before "show more" */
const RELATIONSHIPS_LIMIT = 8

/**
 * Links in the Markdown of the inspector: an element shows in the inspector (with a way back), a view in the tab
 */
function useInspectorRefActions(): MarkdownRefActions {
  const tab = useTab()
  const navigateToView = useNavigateToView()
  return useMemo(() => ({
    openElement: (fqn: Fqn) => tab.send({ type: 'inspector.show', subject: { type: 'element', fqn } }),
    openView: navigateToView,
  }), [tab, navigateToView])
}

/**
 * Inspector of the selected element: what it is, what it is about, what it relates to, where it is shown.
 * Links to other elements go through the tab (its inspector history), links to views through the URL.
 */
export function ElementInspector({ fqn }: { fqn: Fqn }) {
  const tab = useTab()
  const refActions = useInspectorRefActions()
  const styles = useLikeC4Styles()
  const element = useProjectModel().findElement(fqn)
  if (!element) {
    return null
  }
  const show = (target: LikeC4Model.Element) => {
    tab.send({ type: 'inspector.show', subject: { type: 'element', fqn: target.id } })
  }
  const fill = (target: LikeC4Model.Element) => styles.colors(target.color).elements.fill

  const technologies = element.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const children = [...element.children()]
  const incoming = [...element.incoming()]
  const outgoing = [...element.outgoing()]
  // its own views first
  const isOwnView = (v: LikeC4ViewModel) => v._type === 'element' && v.viewOf?.id === element.id
  const views = sortBy([...element.views()], v => (isOwnView(v) ? 0 : 1))
  const metadata = entries(element.metadata).sort(([a], [b]) => a.localeCompare(b))

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header marginBottom="4">
        {/* where the element is, above what it is: the ancestors open in the inspector */}
        <FqnPath element={element} onShow={show} />
        {/* the mark on the line of the title, what it is under the title */}
        <styled.div display="flex" alignItems="center" gap="3" marginTop="2">
          <ElementMark element={element} fill={fill(element)} />
          <styled.h1 minWidth="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
            {element.title}
          </styled.h1>
        </styled.div>
        <styled.div textStyle="caption" color="text.dimmed" marginTop="0.5" paddingInlineStart="[44px]">
          {[element.kind, ...technologies].join(' · ')}
        </styled.div>
      </styled.header>

      {element.tags.length > 0 && (
        <Section>
          <Tags tags={element.tags} marginTop="0" />
        </Section>
      )}

      {(element.hasSummary || element.description.nonEmpty) && (
        <Section display="flex" flexDirection="column" gap="2">
          {element.hasSummary && <MarkdownWithRefs value={element.summary} refActions={refActions} />}
          {element.description.nonEmpty && <MarkdownWithRefs value={element.description} refActions={refActions} />}
        </Section>
      )}

      {(metadata.length > 0 || element.links.length > 0) && (
        <Section>
          <FactList>
            {metadata.map(([key, value]) => (
              <Fragment key={key}>
                <styled.dt textStyle="caption" color="text.dimmed" truncate title={key}>{key}</styled.dt>
                <styled.dd textStyle="control" overflowWrap="anywhere">
                  {typeof value === 'string' ? value : value.join(', ')}
                </styled.dd>
              </Fragment>
            ))}
            {element.links.length > 0 && (
              <>
                <styled.dt textStyle="caption" color="text.dimmed">Links</styled.dt>
                <styled.dd display="flex" flexDirection="column" alignItems="flex-start" gap="0.5">
                  {element.links.map((link, i) => (
                    <FactLink
                      key={`${link.url}-${i}`}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={link.url}>
                      {link.title ?? link.url}
                      <IconExternalLink size={12} stroke={1.5} aria-hidden="true" />
                    </FactLink>
                  ))}
                </styled.dd>
              </>
            )}
          </FactList>
        </Section>
      )}

      {(incoming.length > 0 || outgoing.length > 0) && (
        <Section>
          <SectionTitle>Relationships · {incoming.length} in, {outgoing.length} out</SectionTitle>
          <Relationships
            key={`incoming-${element.id}`}
            title="Incoming"
            element={element}
            relationships={incoming}
            direction="incoming"
            fill={fill}
            onShow={show} />
          <Relationships
            key={`outgoing-${element.id}`}
            title="Outgoing"
            element={element}
            relationships={outgoing}
            direction="outgoing"
            fill={fill}
            onShow={show} />
        </Section>
      )}

      {children.length > 0 && (
        <Section>
          <SectionTitle>Nested elements · {children.length}</SectionTitle>
          <RowList>
            {children.map(child => (
              <ElementRow key={child.id} element={child} fill={fill(child)} onClick={() => show(child)} />
            ))}
          </RowList>
        </Section>
      )}

      {views.length > 0 && (
        <Section>
          <SectionTitle>Views · {views.length}</SectionTitle>
          <RowList>
            {views.map(v => (
              <RowLink
                key={v.id}
                from="/project/$projectId"
                to="./next/$viewId/"
                params={{ viewId: v.id }}
                search>
                <ViewIcon view={v} colored size={15} />
                <RowText flex="1">
                  <span>{viewTitle(v.titleOrId)}</span>
                </RowText>
                {isOwnView(v) && <RowMeta>of this element</RowMeta>}
              </RowLink>
            ))}
          </RowList>
        </Section>
      )}
    </DockBody>
  )
}

/**
 * The element's mark: its icon, or a square of its color with the first letter of its title
 */
function ElementMark({ element, fill }: { element: LikeC4Model.Element; fill: string }) {
  if (element.icon && element.icon !== 'none') {
    return (
      <styled.span flex="none" boxSize="[32px]" display="flex" alignItems="center" justifyContent="center">
        <IconRenderer
          element={{ id: element.id, title: element.title, icon: element.icon }}
          className={elementMarkIconClass} />
      </styled.span>
    )
  }
  return (
    <styled.span
      aria-hidden="true"
      flex="none"
      boxSize="[32px]"
      borderRadius="sm"
      display="flex"
      alignItems="center"
      justifyContent="center"
      fontWeight="semibold"
      color="[#fff]"
      style={{ backgroundColor: fill }}
    >
      {element.title.trim().charAt(0).toUpperCase()}
    </styled.span>
  )
}

const elementMarkIconClass = css({
  boxSize: '[28px]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  '& :where(svg, img)': { width: '100%', height: 'auto', maxHeight: '100%' },
  '& img': { objectFit: 'contain' },
})

/**
 * The identifier of the element as a path: each ancestor in it shows that ancestor in the inspector
 */
function FqnPath({ element, onShow }: { element: LikeC4Model.Element; onShow: (e: LikeC4Model.Element) => void }) {
  const ancestors = [...element.ancestors()].reverse()
  return (
    <styled.div
      aria-label="Identifier"
      // on the line of the back and close buttons, clear of them
      marginTop="-1"
      minHeight="[28px]"
      display="flex"
      alignItems="center"
      flexWrap="wrap"
      paddingInlineEnd="16"
      textStyle="caption"
      fontFamily="mono"
      color="text.dimmed"
      overflowWrap="anywhere"
    >
      {ancestors.map(ancestor => (
        <Fragment key={ancestor.id}>
          <FqnSegment type="button" title={`Show ${ancestor.title}`} onClick={() => onShow(ancestor)}>
            {nameFromFqn(ancestor.id)}
          </FqnSegment>
          <span aria-hidden="true">.</span>
        </Fragment>
      ))}
      <styled.span color="text">{nameFromFqn(element.id)}</styled.span>
    </styled.div>
  )
}

const FqnSegment = styled('button', {
  base: unstyledButton.raw({
    display: 'inline',
    fontFamily: 'mono',
    color: 'text.dimmed',
    cursor: 'pointer',
    borderRadius: 'xs',
    _hover: { color: 'text', textDecoration: 'underline', textUnderlineOffset: '2px' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

const FactList = styled('dl', {
  base: {
    margin: '0',
    display: 'grid',
    gridTemplateColumns: '[minmax(64px, max-content) minmax(0, 1fr)]',
    columnGap: '3',
    rowGap: '1.5',
    alignItems: 'baseline',
    '& dd': { margin: '0', minWidth: '0' },
  },
})

/** An external link among the facts */
const FactLink = styled('a', {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    maxWidth: '100%',
    textStyle: 'control',
    color: 'text.link',
    textDecoration: 'none',
    overflowWrap: 'anywhere',
    _hover: { textDecoration: 'underline', textUnderlineOffset: '2px' },
    '& > svg': { flex: 'none', color: 'text.dimmed' },
  },
})

const rowArrowClass = css({ flex: 'none', marginTop: '[3px]', marginInlineEnd: '-1' })
const inlineArrowClass = css({ display: 'inline', verticalAlign: '[-2px]', marginInlineStart: '1' })

/**
 * Rows of a section: they stand out of it by their own padding, so their text is on the edge of the titles
 */
const RowList = styled('div', {
  base: {
    marginInline: '-2',
  },
})

/** A square of an element's color */
function Swatch({ fill }: { fill: string }) {
  return (
    // on the line of the name: rows with a caption are aligned to the top
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ flex: 'none', marginTop: 5 }}>
      <rect width="10" height="10" rx="2.5" fill={fill} />
    </svg>
  )
}

/** Row of another element: shows it in the inspector */
function ElementRow(
  { element, fill, onClick }: { element: LikeC4Model.Element; fill: string; onClick: () => void },
) {
  const meta = [element.kind, element.technology].filter(Boolean).join(' · ')
  return (
    <RowButton alignItems="flex-start" onClick={onClick}>
      <Swatch fill={fill} />
      <RowText flex="1">
        <styled.span fontWeight="medium">{element.title}</styled.span>
        {meta && <RowCaption>{meta}</RowCaption>}
      </RowText>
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
  fill,
  onShow,
}: {
  title: string
  element: LikeC4Model.Element
  relationships: ReadonlyArray<LikeC4Model.Relationship>
  direction: 'incoming' | 'outgoing'
  fill: (element: LikeC4Model.Element) => string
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
      <styled.h3 margin="0" paddingInline="2" textStyle="caption" color="text.subtle">{title}</styled.h3>
      {shown.map(relation => {
        const [other, own] = direction === 'incoming'
          ? [relation.source, relation.target]
          : [relation.target, relation.source]
        const caption = [
          own.id !== element.id && (direction === 'incoming' ? `to ${own.title}` : `from ${own.title}`),
          relation.title,
          relation.technology,
        ].filter(Boolean).join(' · ')
        return (
          <RowButton key={relation.id} alignItems="flex-start" onClick={() => onShow(other)}>
            {/* outgoing: the arrow leads to the element; the direction is in the group title for assistive technology */}
            {direction === 'outgoing' && (
              <IconArrowRight size={14} stroke={2} aria-hidden="true" className={rowArrowClass} />
            )}
            <Swatch fill={fill(other)} />
            <RowText wrap flex="1">
              <styled.span fontWeight="medium">
                {other.title}
                {direction === 'incoming' && (
                  <IconArrowRight size={14} stroke={2} aria-hidden="true" className={inlineArrowClass} />
                )}
              </styled.span>
              {caption && <RowCaption>{caption}</RowCaption>}
            </RowText>
          </RowButton>
        )
      })}
      {hidden > 0 && (
        <RowButton color="text.dimmed" onClick={() => setExpanded(true)}>
          <span>Show {hidden} more</span>
        </RowButton>
      )}
    </RowList>
  )
}

function Tags({ tags, ...props }: { tags: ReadonlyArray<string> } & HTMLStyledProps<'ul'>) {
  return (
    <styled.ul
      display="flex"
      flexWrap="wrap"
      gap="1"
      marginTop="2"
      marginBottom="0"
      padding="0"
      listStyleType="none"
      aria-label="Tags"
      {...props}>
      {tags.map(tag => <Tag key={tag}>#{tag}</Tag>)}
    </styled.ul>
  )
}

/** Links of an element or a view, open in a new browser tab */
function Links({ links }: { links: LikeC4ViewModel['links'] }) {
  if (links.length === 0) {
    return null
  }
  return (
    <Section>
      <SectionTitle>Links</SectionTitle>
      <RowList>
        {links.map((link, i) => (
          <RowAnchor key={`${link.url}-${i}`} href={link.url} target="_blank" rel="noopener noreferrer">
            <RowText>
              <span>{link.title ?? link.url}</span>
              {link.title && <RowCaption>{link.url}</RowCaption>}
            </RowText>
            <IconExternalLink size={14} stroke={1.5} />
          </RowAnchor>
        ))}
      </RowList>
    </Section>
  )
}

/**
 * The folders of a view, as the path of the views browser shows them (not links here)
 */
function FolderPath({ folder }: { folder: LikeC4ViewModel['folder'] }) {
  return (
    <styled.nav
      aria-label="Folder"
      display="flex"
      flexWrap="wrap"
      alignItems="center"
      gap="1"
      marginTop="1.5"
      marginInlineStart="-1.5"
      textStyle="caption"
      color="text.dimmed"
    >
      {folder.breadcrumbs.filter(f => !f.isRoot).map((f, i) => (
        <styled.span key={f.path} display="contents">
          {i > 0 && <span aria-hidden="true">/</span>}
          <styled.span display="inline-flex" alignItems="center" gap="1" paddingInline="1.5" paddingBlock="0.5">
            {i === 0 && <IconFolder size={12} stroke={1.5} aria-hidden="true" />}
            {f.title}
          </styled.span>
        </styled.span>
      ))}
    </styled.nav>
  )
}

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

const driftReasons: Record<LayoutedViewDriftReason, string> = {
  'removed': 'the view was removed',
  'type-changed': 'the view type changed',
  'nodes-added': 'elements were added',
  'nodes-removed': 'elements were removed',
  'nodes-drift': 'elements changed',
  'edges-added': 'relationships were added',
  'edges-removed': 'relationships were removed',
  'edges-drift': 'relationships changed',
}

/**
 * The view was laid out by hand, and the model changed since: what changed, and a way to compare
 * (when the diagram of the tab shows this view and can compare)
 */
function DriftWarning({ view }: { view: LikeC4ViewModel }) {
  const [compare, { toggleCompare }] = useDiagramCompareLayout()
  const drifts = (view.isLayouted() ? view.$manual?.drifts : null) ?? []
  const canCompare = compare.isEnabled && compare.viewId === view.id
  const comparing = canCompare && compare.state === 'comparing'

  return (
    <Section
      role="status"
      display="flex"
      gap="2"
      padding="2.5"
      borderRadius="sm"
      backgroundColor="status.warning.light"
      color="status.warning.light.text"
    >
      <styled.span flex="none" display="inline-flex" paddingTop="0.5">
        <IconAlertTriangle size={16} stroke={1.5} aria-hidden="true" />
      </styled.span>
      <styled.div minWidth="0" display="flex" flexDirection="column" alignItems="flex-start" gap="1">
        <styled.div textStyle="control" fontWeight="medium">Out of sync with the model</styled.div>
        <styled.p textStyle="caption" color="inherit" margin="0">
          The view was laid out by hand, and since then {drifts.length > 0
            ? drifts.map(d => driftReasons[d]).join(', ')
            : 'the model changed'}.
        </styled.p>
        {canCompare && (
          <RecipeButton
            type="button"
            variant="default"
            size="sm"
            marginTop="1"
            marginInlineStart="-2"
            color="inherit"
            aria-pressed={comparing}
            onClick={() => toggleCompare()}
          >
            {comparing ? 'Stop comparing' : 'Compare with the current model'}
          </RecipeButton>
        )}
      </styled.div>
    </Section>
  )
}

const Tag = styled('li', {
  base: {
    layerStyle: 'surface.sunken',
    textStyle: 'caption',
    borderRadius: 'sm',
    paddingInline: '1.5',
  },
})

/** Row of an external link */
const RowAnchor = styled('a', {
  base: {
    layerStyle: 'listItem',
    textStyle: 'control',
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    minHeight: '[30px]',
    paddingInline: '2',
    paddingBlock: '1',
    borderRadius: 'sm',
    textDecoration: 'none',
    '& > span:first-child': { flex: '1' },
    '& > svg': { flex: 'none', color: 'text.dimmed' },
  },
})

const viewKinds = {
  element: 'Element view',
  deployment: 'Deployment view',
  dynamic: 'Dynamic view',
} as const

/**
 * Inspector of a view: the tab's, while no element is picked
 */
export function ViewInspector({ viewId }: { viewId: ViewId }) {
  const refActions = useInspectorRefActions()
  const view = useProjectModel().findView(viewId)
  if (!view) {
    return null
  }
  const description = view.description
  const nodes = [...view.nodes()].length
  const edges = [...view.edges()].length
  const viewOf = view.viewOf

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header paddingInlineEnd="8" marginBottom="4">
        <styled.div textStyle="caption" color="text.dimmed">{viewKinds[view._type]}</styled.div>
        <styled.h1 textStyle="sectionTitle" color="text.heading">{view.titleOrUntitled}</styled.h1>
        {viewOf && (
          <styled.div textStyle="caption" color="text.subtle" marginTop="1">
            View of {viewOf.title}
          </styled.div>
        )}
        {!view.folder.isRoot && <FolderPath folder={view.folder} />}
        {view.tags.length > 0 && <Tags tags={view.tags} />}
      </styled.header>

      {view._type === 'dynamic' && (
        <Section>
          <StartWalkthrough placement="inspector" />
        </Section>
      )}

      {view.hasLayoutDrifts && <DriftWarning view={view} />}

      {description.nonEmpty && (
        <Section>
          <SectionTitle>Description</SectionTitle>
          <MarkdownWithRefs value={description} refActions={refActions} />
        </Section>
      )}

      <Links links={view.links} />

      <Section>
        <SectionTitle>Identifier</SectionTitle>
        <styled.code textStyle="caption" color="text" fontFamily="mono">{view.id}</styled.code>
      </Section>

      <Section display="grid" gridTemplateColumns="1fr 1fr" gap="2" marginBottom="0">
        <Stat>
          <SectionTitle marginBottom="0">Nodes</SectionTitle>
          <styled.div textStyle="count" color="text.heading">{nodes}</styled.div>
        </Stat>
        <Stat>
          <SectionTitle marginBottom="0">Relationships</SectionTitle>
          <styled.div textStyle="count" color="text.heading">{edges}</styled.div>
        </Stat>
      </Section>
    </DockBody>
  )
}
