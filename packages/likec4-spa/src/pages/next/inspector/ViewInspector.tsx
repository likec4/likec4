import type { LikeC4ViewModel } from '@likec4/core/model'
import type { LayoutedViewDriftReason, ViewId } from '@likec4/core/types'
import { MarkdownWithRefs, useDiagramCompareLayout } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { IconAlertTriangle, IconFolder } from '@tabler/icons-react'
import { useProjectModel } from '../../../hooks'
import { LinkButton } from '../LinkButton'
import { StartWalkthrough } from '../StartWalkthrough'
import { DockBody, Section, SectionTitle } from '../ui'
import { ViewVariantSwitch } from '../ViewVariantMenu'
import { useInspectorRefActions } from './hooks'
import { RecipeButton, Tags } from './parts'

const viewKinds = {
  element: 'Element view',
  deployment: 'Deployment view',
  dynamic: 'Dynamic view',
} as const

const Stat = styled('div', {
  base: {
    layerStyle: 'surface.sunken',
    borderRadius: 'sm',
    padding: '2',
  },
})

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
      <styled.header paddingInlineEnd="[var(--inspector-actions, 32px)]" marginBottom="4">
        <styled.div textStyle="caption" color="text.dimmed">{viewKinds[view._type]}</styled.div>
        <styled.h1 textStyle="sectionTitle" color="text.heading">{view.titleOrUntitled}</styled.h1>
        {viewOf && (
          <styled.div textStyle="caption" color="text.subtle" marginTop="1">
            View of {viewOf.title}
          </styled.div>
        )}
        {!view.folder.isRoot && <FolderPath folder={view.folder} />}
        <Tags tags={view.tags} />
      </styled.header>

      {view._type === 'dynamic' && (
        <Section display="flex" flexWrap="wrap" alignItems="center" gap="3">
          <StartWalkthrough placement="inspector" />
          <ViewVariantSwitch />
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
      textStyle="caption"
      color="text.dimmed"
    >
      {folder.breadcrumbs.filter(f => !f.isRoot).map((f, i) => (
        <styled.span key={f.path} display="contents">
          {i > 0 && <span aria-hidden="true">/</span>}
          <styled.span display="inline-flex" alignItems="center" gap="1">
            {i === 0 && <IconFolder size={12} stroke={1.5} aria-hidden="true" />}
            {f.title}
          </styled.span>
        </styled.span>
      ))}
    </styled.nav>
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
      <styled.div display="flex" flexWrap="wrap" gap="1.5">
        {links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
      </styled.div>
    </Section>
  )
}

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
 * (when the diagram of the tab shows this view and can compare); while it compares, the top bar has its controls
 * and the left dock the drifts
 */
function DriftWarning({ view }: { view: LikeC4ViewModel }) {
  const [compare, compareOps] = useDiagramCompareLayout()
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
            onClick={() => compareOps.toggleCompare()}
          >
            {comparing ? 'Stop comparing' : 'Compare with the current model'}
          </RecipeButton>
        )}
      </styled.div>
    </Section>
  )
}
