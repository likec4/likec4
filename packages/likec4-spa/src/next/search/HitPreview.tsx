import type { LikeC4Model, LikeC4ViewModel } from '@likec4/core/model'
import type { AnyLayouted, ViewId } from '@likec4/core/types'
import type { SearchHit } from './model-search'
import { LikeC4ViewThumbnail, MarkdownWithRefs, useLikeC4Styles, ViewIcon } from '@likec4/diagram'
import { HStack, styled } from '@likec4/styles/jsx'
import { type ReactNode, Fragment } from 'react'
import { entries, sortBy } from 'remeda'
import { useProjectModel } from '../../hooks'
import { type ElementLook, useElementLook, useInstanceLook } from '../elements/element-look'
import { ElementLabel, ElementRowLabel } from '../elements/ElementLabel'
import { ElementMark } from '../elements/ElementMark'
import { RelationshipEnds, RelationshipRowLabel } from '../elements/RelationshipLabel'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { RowButton, RowCaption, RowList, RowMeta, RowText } from '../ui/rows'
import { Fact, FactList, Section, SectionTitle } from '../ui/sections'

/** How many relationships of each direction the preview lists, the inspector has them all */
const RELATIONSHIPS_LIMIT = 5

/** How many views the preview lists */
const VIEWS_LIMIT = 6

/** How many of those deployed in a deployment node the preview lists */
const INSIDE_LIMIT = 6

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
  // The model the search goes through, not the one of the diagram (`useLikeC4Model`): with a model diff selected,
  // that one gives the element from the model after the diff, and `element.views()` there has views
  // of the elements the diff removes, whose `viewOf` throws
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
    case 'deployment': {
      const deployed = model.deployment.findElement(hit.id)
      return deployed ? <DeploymentPreview deployed={deployed} actions={actions} onClose={onClose} /> : null
    }
  }
}

function ElementPreview({ element, actions, onClose }: {
  element: LikeC4Model.Element
  actions: ReactNode
  onClose: () => void
}) {
  const look = useElementLook()
  const technologies = element.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const incoming = [...element.incoming()]
  const outgoing = [...element.outgoing()]
  const isOwnView = (v: LikeC4ViewModel) => v._type === 'element' && v.viewOf?.id === element.id
  const views = sortBy([...element.views()], v => (isOwnView(v) ? 0 : 1))
  const metadata = entries(element.metadata).sort(([a], [b]) => a.localeCompare(b))

  return (
    <>
      <header>
        <HStack gap="3">
          <ElementMark element={element} fill={look(element).fill} />
          <styled.h2 margin="0" minWidth="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
            {element.title}
          </styled.h2>
        </HStack>
        <Caption>
          {[element.kind, ...technologies].join(' · ')} · <styled.span fontFamily="mono">{element.id}</styled.span>
        </Caption>
        <Tags tags={element.tags} marginTop="2.5" />
      </header>

      {actions}

      {element.description.nonEmpty && (
        <Section>
          <MarkdownWithRefs value={element.description} style={{ fontSize: 15 }} />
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
          <RelationshipRows element={element} relationships={incoming} direction="incoming" look={look} />
          <RelationshipRows element={element} relationships={outgoing} direction="outgoing" look={look} />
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
        <HStack gap="3">
          <ViewIcon view={view} colored size={24} />
          <styled.h2 margin="0" minWidth="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
            {view.titleOrId}
          </styled.h2>
        </HStack>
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
  const look = useElementLook()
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
        <styled.h2 margin="0" marginTop="1" textStyle="sectionTitle" color="text.heading">
          <RelationshipEnds
            source={{ title: relation.source.title, look: look(relation.source) }}
            target={{ title: relation.target.title, look: look(relation.target) }} />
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

/**
 * A deployed instance or a deployment node, as the inspector shows them: what it is and where,
 * then what an element has. An instance has the relationships of its element
 */
function DeploymentPreview({ deployed, actions, onClose }: {
  deployed: LikeC4Model.DeploymentElement
  actions: ReactNode
  onClose: () => void
}) {
  const styles = useLikeC4Styles()
  const elementLook = useElementLook()
  const instanceLook = useInstanceLook()
  const look = (of: LikeC4Model.DeploymentElement): ElementLook =>
    of.isInstance() ? instanceLook(of) : { shape: of.shape, fill: styles.colors(of.color).elements.fill }
  const element = deployed.isInstance() ? deployed.element : null
  const technologies = deployed.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  // the deployment nodes it is in, from the top
  const path = [...deployed.ancestors()].reverse().map(a => a.title)
  const inside = deployed.isDeploymentNode() ? [...deployed.children()] : []
  const incoming = element ? [...element.incoming()] : []
  const outgoing = element ? [...element.outgoing()] : []
  const metadata = entries(deployed.metadata).sort(([a], [b]) => a.localeCompare(b))
  const views = [...deployed.views()]
  const hidden = inside.length - INSIDE_LIMIT

  return (
    <>
      <header>
        <HStack gap="3">
          <ElementMark element={deployed} fill={look(deployed).fill} />
          <styled.h2 margin="0" minWidth="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
            {deployed.title}
          </styled.h2>
        </HStack>
        <Caption>
          {[element && 'instance', deployed.kind, ...technologies].filter(Boolean).join(' · ')} ·{' '}
          <styled.span fontFamily="mono">{deployed.id}</styled.span>
        </Caption>
        <Tags tags={deployed.tags} marginTop="2.5" />
      </header>

      {actions}

      {(element || path.length > 0) && (
        <Section>
          <FactList>
            {element && (
              <Fact label="instance of">
                <styled.span textStyle="control">
                  <ElementLabel look={elementLook(element)}>
                    <styled.span overflowWrap="anywhere">{element.title}</styled.span>
                  </ElementLabel>
                </styled.span>
              </Fact>
            )}
            {path.length > 0 && (
              <Fact label={element ? 'deployed to' : 'in'}>
                <styled.span textStyle="control" overflowWrap="anywhere">{path.join(' / ')}</styled.span>
              </Fact>
            )}
          </FactList>
        </Section>
      )}

      {deployed.description.nonEmpty && (
        <Section>
          <MarkdownWithRefs value={deployed.description} style={{ fontSize: 15 }} />
        </Section>
      )}

      {metadata.length > 0 && (
        <Section>
          <Facts entries={metadata} />
        </Section>
      )}

      {inside.length > 0 && (
        <Section>
          <SectionTitle>Inside · {inside.length}</SectionTitle>
          <RowList>
            {inside.slice(0, INSIDE_LIMIT).map(child => (
              <StaticRow key={child.id}>
                <ElementRowLabel
                  look={look(child)}
                  name={child.title}
                  caption={[child.isInstance() && 'instance', child.kind, child.technology].filter(Boolean).join(' · ')}
                />
              </StaticRow>
            ))}
            {hidden > 0 && (
              <StaticRow>
                <RowCaption color="text.dimmed">and {hidden} more</RowCaption>
              </StaticRow>
            )}
          </RowList>
        </Section>
      )}

      {element && (incoming.length > 0 || outgoing.length > 0) && (
        <Section>
          <SectionTitle>Relationships of {element.title} · {incoming.length} in, {outgoing.length} out</SectionTitle>
          <RelationshipRows element={element} relationships={incoming} direction="incoming" look={elementLook} />
          <RelationshipRows element={element} relationships={outgoing} direction="outgoing" look={elementLook} />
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
function RelationshipRows({ element, relationships, direction, look }: {
  element: LikeC4Model.Element
  relationships: ReadonlyArray<LikeC4Model.Relationship>
  direction: 'incoming' | 'outgoing'
  look: (element: LikeC4Model.Element) => ElementLook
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
      {relationships.slice(0, RELATIONSHIPS_LIMIT).map(relation => (
        <StaticRow key={relation.id}>
          <RelationshipRowLabel element={element} relation={relation} direction={direction} look={look} />
        </StaticRow>
      ))}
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
  const tab = useTab()
  const open = (viewId: ViewId) => {
    onClose()
    tab.send({ type: 'diagram.navigateTo', viewId })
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
