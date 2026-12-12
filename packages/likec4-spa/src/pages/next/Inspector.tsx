import type { LikeC4Model, LikeC4ViewModel } from '@likec4/core/model'
import type { Fqn, ViewId } from '@likec4/core/types'
import type { LayoutedViewDriftReason } from '@likec4/core/types'
import { type MarkdownRefActions, MarkdownWithRefs, useDiagramCompareLayout } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconAlertTriangle, IconExternalLink, IconFolder } from '@tabler/icons-react'
import { Fragment, useMemo, useState } from 'react'
import { entries, partition } from 'remeda'
import { useProjectModel } from '../../hooks'
import { useNavigateToView } from './shell.context'
import { useTab } from './shell.ctx'
import { StartWalkthrough } from './StartWalkthrough'
import { DockBody, RowButton, RowCaption, RowLink, RowMeta, RowText, Section, SectionTitle } from './ui'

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
 * Inspector of the selected element: what the details of the element on the diagram show, in the dock.
 * Links to other elements go through the tab (its inspector history), links to views through the URL.
 */
export function ElementInspector({ fqn }: { fqn: Fqn }) {
  const tab = useTab()
  const refActions = useInspectorRefActions()
  const element = useProjectModel().findElement(fqn)
  if (!element) {
    return null
  }
  const show = (target: LikeC4Model.Element) => {
    tab.send({ type: 'inspector.show', subject: { type: 'element', fqn: target.id } })
  }

  const technologies = element.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const parent = element.parent
  const children = [...element.children()]
  const incoming = [...element.incoming()]
  const outgoing = [...element.outgoing()]
  const [scopedViews, otherViews] = partition(
    [...element.views()],
    v => v._type === 'element' && v.viewOf?.id === element.id,
  )

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header paddingRight="16" marginBottom="4">
        <styled.div textStyle="caption">{element.kind}</styled.div>
        <styled.h1 textStyle="sectionTitle">{element.title}</styled.h1>
        {technologies.length > 0 && (
          <styled.div textStyle="caption" color="text.subtle" marginTop="1">
            {technologies.join(' · ')}
          </styled.div>
        )}
        {element.tags.length > 0 && <Tags tags={element.tags} />}
      </styled.header>

      {element.hasSummary && (
        <Section>
          <SectionTitle>Summary</SectionTitle>
          <MarkdownWithRefs value={element.summary} refActions={refActions} />
        </Section>
      )}

      {element.description.nonEmpty && (
        <Section>
          <SectionTitle>Description</SectionTitle>
          <MarkdownWithRefs value={element.description} refActions={refActions} />
        </Section>
      )}

      <Links links={element.links} />

      {element.hasMetadata() && (
        <Section>
          <SectionTitle>Metadata</SectionTitle>
          <MetadataList>
            {entries(element.metadata)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, value]) => (
                <Fragment key={key}>
                  <styled.dt textStyle="caption" truncate title={key}>{key}</styled.dt>
                  <styled.dd textStyle="control" overflowWrap="anywhere">
                    {typeof value === 'string' ? value : value.join(', ')}
                  </styled.dd>
                </Fragment>
              ))}
          </MetadataList>
        </Section>
      )}

      <Section>
        <SectionTitle>Identifier</SectionTitle>
        <styled.code textStyle="caption" color="text" fontFamily="mono">{element.id}</styled.code>
      </Section>

      {parent && (
        <Section>
          <SectionTitle>Parent</SectionTitle>
          <ElementRow element={parent} onClick={() => show(parent)} />
        </Section>
      )}

      {children.length > 0 && (
        <Section>
          <SectionTitle>Nested elements · {children.length}</SectionTitle>
          {children.map(child => <ElementRow key={child.id} element={child} onClick={() => show(child)} />)}
        </Section>
      )}

      <Relationships
        key={`incoming-${element.id}`}
        title="Incoming"
        element={element}
        relationships={incoming}
        direction="incoming"
        onShow={show} />
      <Relationships
        key={`outgoing-${element.id}`}
        title="Outgoing"
        element={element}
        relationships={outgoing}
        direction="outgoing"
        onShow={show} />

      <ViewList title="Views of the element" views={scopedViews} />
      <ViewList title="Appears in views" views={otherViews} />
    </DockBody>
  )
}

function Tags({ tags }: { tags: ReadonlyArray<string> }) {
  return (
    <styled.ul
      display="flex"
      flexWrap="wrap"
      gap="1"
      marginTop="2"
      padding="0"
      listStyleType="none"
      aria-label="Tags">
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
      {links.map((link, i) => (
        <RowAnchor key={`${link.url}-${i}`} href={link.url} target="_blank" rel="noopener noreferrer">
          <RowText>
            <span>{link.title ?? link.url}</span>
            {link.title && <RowCaption>{link.url}</RowCaption>}
          </RowText>
          <IconExternalLink size={14} stroke={1.5} />
        </RowAnchor>
      ))}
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

const MetadataList = styled('dl', {
  base: {
    display: 'grid',
    gridTemplateColumns: '[minmax(0, max-content) minmax(0, 1fr)]',
    columnGap: '3',
    rowGap: '1',
    alignItems: 'baseline',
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

/** Row of another element: shows it in the inspector */
function ElementRow({ element, onClick }: { element: LikeC4Model.Element; onClick: () => void }) {
  const meta = [element.kind, element.technology].filter(Boolean).join(' · ')
  return (
    <RowButton onClick={onClick}>
      <RowText>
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
  onShow,
}: {
  title: string
  element: LikeC4Model.Element
  relationships: ReadonlyArray<LikeC4Model.Relationship>
  direction: 'incoming' | 'outgoing'
  onShow: (element: LikeC4Model.Element) => void
}) {
  const [expanded, setExpanded] = useState(false)
  if (relationships.length === 0) {
    return null
  }
  const shown = expanded ? relationships : relationships.slice(0, RELATIONSHIPS_LIMIT)
  const hidden = relationships.length - shown.length

  return (
    <Section>
      <SectionTitle>{title} · {relationships.length}</SectionTitle>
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
          <RowButton key={relation.id} onClick={() => onShow(other)}>
            <RowText>
              <styled.span fontWeight="medium">
                {direction === 'incoming' ? `${other.title} →` : `→ ${other.title}`}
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
    </Section>
  )
}

/** Views as links: they open in the tab, as the views navigation does */
function ViewList({ title, views }: { title: string; views: ReadonlyArray<LikeC4ViewModel> }) {
  if (views.length === 0) {
    return null
  }
  return (
    <Section>
      <SectionTitle>{title}</SectionTitle>
      {views.map(v => (
        <RowLink
          key={v.id}
          from="/project/$projectId"
          to="./next/$viewId/"
          params={{ viewId: v.id }}
          search>
          <span>{v.titleOrId}</span>
          <RowMeta>{v._type}</RowMeta>
        </RowLink>
      ))}
    </Section>
  )
}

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
      <styled.header paddingRight="8" marginBottom="4">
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

      {view.hasLayoutDrifts && <DriftWarning view={view} />}

      {description.nonEmpty && (
        <Section>
          <SectionTitle>Description</SectionTitle>
          <MarkdownWithRefs value={description} refActions={refActions} />
        </Section>
      )}

      {view._type === 'dynamic' && (
        <Section>
          <StartWalkthrough placement="inspector" />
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
