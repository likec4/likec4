import type { LikeC4Model, LikeC4ViewModel } from '@likec4/core/model'
import type { AnyLayouted, ViewId } from '@likec4/core/types'
import type { SearchHit } from './model-search'
import { LikeC4ViewThumbnail, MarkdownWithRefs, useLikeC4Styles, ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { IconArrowRight } from '@tabler/icons-react'
import { type ReactNode, Fragment } from 'react'
import { entries, sortBy } from 'remeda'
import { useCurrentViewModel, useProjectModel } from '../../../hooks'
import { useNavigateToView } from '../hooks'
import { ElementMark, FactList, RowList, Swatch, Tags } from '../inspector/parts'
import { RowButton, RowCaption, RowMeta, RowText, Section, SectionTitle } from '../ui'

/** How many relationships of each direction the preview lists, the inspector has them all */
const RELATIONSHIPS_LIMIT = 5
/** How many views the preview lists */
const VIEWS_LIMIT = 6

/**
 * What the active hit is, read only: the header, the actions under it, then what the inspector would show.
 * Rows of views open the view; the rest is not interactive, the focus stays in the search field.
 */
export function HitPreview({ hit, actions, onClose }: {
  hit: SearchHit
  /** The actions of the hit, under its header */
  actions: ReactNode
  onClose: () => void
}) {
  const model = useProjectModel()
  switch (hit.type) {
    case 'element': {
      const element = model.findElement(hit.id)
      return element ? <ElementPreview element={element} actions={actions} onClose={onClose} /> : null
    }
    case 'view': {
      const view = model.findView(hit.id)
      return view ? <ViewPreview view={view} actions={actions} /> : null
    }
    case 'relationship': {
      const relation = model.findRelationship(hit.id)
      return relation?.isModelRelation()
        ? <RelationshipPreview relation={relation} actions={actions} onClose={onClose} />
        : null
    }
  }
}

function ElementPreview({ element, actions, onClose }: {
  element: LikeC4Model.Element
  actions: ReactNode
  onClose: () => void
}) {
  const viewModel = useCurrentViewModel()
  const fill = (target: LikeC4Model.Element) => {
    const color = viewModel.findNodeWithElement(target.id)?.color ?? target.color
    return viewModel.$model.$styles.colors(color).elements.fill
  }
  const technologies = element.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const incoming = [...element.incoming()]
  const outgoing = [...element.outgoing()]
  const isOwnView = (v: LikeC4ViewModel) => v._type === 'element' && v.viewOf?.id === element.id
  const views = sortBy([...element.views()], v => (isOwnView(v) ? 0 : 1))
  const metadata = entries(element.metadata).sort(([a], [b]) => a.localeCompare(b))
  const text = element.hasSummary ? element.summary : element.description

  return (
    <>
      <header>
        <styled.div display="flex" alignItems="center" gap="3">
          <ElementMark element={element} fill={fill(element)} />
          <styled.h2 margin="0" minWidth="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
            {element.title}
          </styled.h2>
        </styled.div>
        <Caption>
          {[element.kind, ...technologies].join(' · ')} · <styled.span fontFamily="mono">{element.id}</styled.span>
        </Caption>
        <Tags tags={element.tags} marginTop="2.5" />
      </header>

      {actions}

      {text.nonEmpty && (
        <Section>
          <MarkdownWithRefs value={text} />
        </Section>
      )}

      {metadata.length > 0 && (
        <Section>
          <Facts entries={metadata} />
        </Section>
      )}

      {(incoming.length > 0 || outgoing.length > 0) && (
        <Section>
          <SectionTitle>Relationships · {incoming.length} in, {outgoing.length} out</SectionTitle>
          <RelationshipRows element={element} relationships={incoming} direction="incoming" fill={fill} />
          <RelationshipRows element={element} relationships={outgoing} direction="outgoing" fill={fill} />
        </Section>
      )}

      {views.length > 0 && (
        <ViewRows
          views={views}
          meta={v => isOwnView(v) ? 'of this element' : null}
          onClose={onClose} />
      )}
    </>
  )
}

function ViewPreview({ view, actions }: { view: LikeC4Model.View<AnyLayouted>; actions: ReactNode }) {
  const folder = view.folder.isRoot ? [] : view.folder.breadcrumbs.map(f => f.title)
  return (
    <>
      <header>
        <styled.div display="flex" alignItems="center" gap="3">
          <ViewIcon view={view} colored size={24} />
          <styled.h2 margin="0" minWidth="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
            {view.titleOrId}
          </styled.h2>
        </styled.div>
        <Caption>{[`${view._type} view`, ...folder].join(' · ')}</Caption>
        <Tags tags={view.tags} marginTop="2.5" />
      </header>

      {actions}

      <Thumbnail view={view} />

      {view.description.nonEmpty && (
        <Section>
          <MarkdownWithRefs value={view.description} />
        </Section>
      )}
    </>
  )
}

function RelationshipPreview({ relation, actions, onClose }: {
  relation: LikeC4Model.Relationship
  actions: ReactNode
  onClose: () => void
}) {
  const viewModel = useCurrentViewModel()
  const fill = (target: LikeC4Model.Element) => {
    const color = viewModel.findNodeWithElement(target.id)?.color ?? target.color
    return viewModel.$model.$styles.colors(color).elements.fill
  }
  const facts: Array<[string, string | ReadonlyArray<string>]> = [
    ...(relation.kind ? [['kind', relation.kind] as [string, string]] : []),
    ...(relation.technology ? [['technology', relation.technology] as [string, string]] : []),
    ...entries(relation.metadata).sort(([a], [b]) => a.localeCompare(b)),
  ]
  const views = [...relation.views()]
  return (
    <>
      <header>
        <Caption marginTop="0">Relationship</Caption>
        <styled.h2
          margin="0"
          marginTop="1"
          textStyle="sectionTitle"
          color="text.heading"
          display="flex"
          flexWrap="wrap"
          alignItems="center"
          columnGap="2">
          <Swatch fill={fill(relation.source)} />
          {relation.source.title}
          <styled.span color="text.dimmed" display="inline-flex" aria-label="to">
            <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
          </styled.span>
          <Swatch fill={fill(relation.target)} />
          {relation.target.title}
        </styled.h2>
        {relation.title && <Caption color="text">{relation.title}</Caption>}
        <Tags tags={relation.tags} marginTop="2.5" />
      </header>

      {actions}

      {relation.description.nonEmpty && (
        <Section>
          <MarkdownWithRefs value={relation.description} />
        </Section>
      )}

      {facts.length > 0 && (
        <Section>
          <Facts entries={facts} />
        </Section>
      )}

      {views.length > 0 && <ViewRows views={views} meta={() => null} onClose={onClose} />}
    </>
  )
}

function Facts({ entries }: { entries: ReadonlyArray<readonly [string, string | ReadonlyArray<string>]> }) {
  return (
    <FactList>
      {entries.map(([key, value]) => (
        <Fragment key={key}>
          <styled.dt textStyle="caption" color="text.dimmed" truncate title={key}>{key}</styled.dt>
          <styled.dd textStyle="control" overflowWrap="anywhere">
            {typeof value === 'string' ? value : value.join(', ')}
          </styled.dd>
        </Fragment>
      ))}
    </FactList>
  )
}

/**
 * The first relationships of one direction, as the inspector lists them, but read only
 */
function RelationshipRows({ element, relationships, direction, fill }: {
  element: LikeC4Model.Element
  relationships: ReadonlyArray<LikeC4Model.Relationship>
  direction: 'incoming' | 'outgoing'
  fill: (element: LikeC4Model.Element) => string
}) {
  if (relationships.length === 0) {
    return null
  }
  const hidden = relationships.length - RELATIONSHIPS_LIMIT
  return (
    <RowList marginTop="1.5" _first={{ marginTop: '0' }}>
      <styled.h3 margin="0" paddingInline="2" textStyle="caption" color="text.dimmed">
        {direction === 'incoming' ? 'Incoming' : 'Outgoing'}
      </styled.h3>
      {relationships.slice(0, RELATIONSHIPS_LIMIT).map(relation => {
        const [other, own] = direction === 'incoming'
          ? [relation.source, relation.target]
          : [relation.target, relation.source]
        const caption = [
          own.id !== element.id && (direction === 'incoming' ? `to ${own.title}` : `from ${own.title}`),
          relation.title,
          relation.technology,
        ].filter(Boolean).join(' · ')
        return (
          <StaticRow key={relation.id}>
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
          </StaticRow>
        )
      })}
      {hidden > 0 && (
        <StaticRow>
          <RowCaption color="text.dimmed">and {hidden} more</RowCaption>
        </StaticRow>
      )}
    </RowList>
  )
}

/** The views with the subject: each opens its view, and the search closes */
function ViewRows({ views, meta, onClose }: {
  views: ReadonlyArray<LikeC4Model.View>
  meta: (view: LikeC4Model.View) => string | null
  onClose: () => void
}) {
  const navigateToView = useNavigateToView()
  const open = (viewId: ViewId) => {
    onClose()
    navigateToView(viewId)
  }
  const hidden = views.length - VIEWS_LIMIT
  return (
    <Section>
      <SectionTitle>Views · {views.length}</SectionTitle>
      <RowList>
        {views.slice(0, VIEWS_LIMIT).map(v => (
          <RowButton key={v.id} tabIndex={-1} onClick={() => open(v.id)}>
            <ViewIcon view={v} colored size={15} />
            <RowText flex="1">
              <span>{v.titleOrId}</span>
            </RowText>
            {meta(v) && <RowMeta>{meta(v)}</RowMeta>}
          </RowButton>
        ))}
        {hidden > 0 && (
          <StaticRow>
            <RowCaption color="text.dimmed">and {hidden} more</RowCaption>
          </StaticRow>
        )}
      </RowList>
    </Section>
  )
}

/** The diagram of the view, as a plain SVG of its layout */
function Thumbnail({ view }: { view: LikeC4Model.View<AnyLayouted> }) {
  // the project model is layouted: its views have their diagrams
  const layouted = view.$layouted
  return (
    <ThumbnailBox aria-hidden="true">
      <LikeC4ViewThumbnail view={layouted} />
    </ThumbnailBox>
  )
}

const Caption = styled('div', {
  base: {
    textStyle: 'caption',
    color: 'text.dimmed',
    marginTop: '1',
  },
})

/** A row of a list that does nothing: the look of the inspector rows without their hover */
const StaticRow = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '2',
    minHeight: '[30px]',
    paddingInline: '2',
    paddingBlock: '1',
    textStyle: 'control',
  },
})

const ThumbnailBox = styled('div', {
  base: {
    position: 'relative',
    flex: 'none',
    height: '[200px]',
    marginBottom: '4',
    overflow: 'hidden',
    padding: '2',
    borderRadius: 'md',
    border: '[1px solid {colors.border.subtle}]',
    backgroundColor: 'surface.canvas',
    backgroundImage: '[radial-gradient(var(--colors-diagram-background-pattern) 1px, transparent 1px)]',
    backgroundSize: '[16px 16px]',
  },
})

const rowArrowClass = css({ flex: 'none', marginTop: '[3px]', marginInlineEnd: '-1' })
const inlineArrowClass = css({ display: 'inline', verticalAlign: '[-2px]', marginInlineStart: '1' })
