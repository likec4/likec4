import type { LikeC4ViewModel } from '@likec4/core/model'
import type { ViewId } from '@likec4/core/types'
import { MarkdownWithRefs, useDiagramCompareLayout, useLikeC4Model } from '@likec4/diagram'
import { HStack, styled, VStack, Wrap } from '@likec4/styles/jsx'
import { IconAlertTriangle, IconFolder } from '@tabler/icons-react'
import { driftText } from '../changes/drift-text'
import { StartWalkthrough } from '../controls/StartWalkthrough'
import { ViewVariantSwitch } from '../controls/ViewVariantSwitch'
import { useElementLook } from '../elements/element-look'
import { ElementLabel } from '../elements/ElementLabel'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { InlineButton, RecipeButton } from '../ui/buttons'
import { DockBody, StickyHead } from '../ui/dock'
import { Fact, FactList, Section, SectionTitle } from '../ui/sections'
import { useIsViewEdited } from './hooks'
import { InspectorCaption } from './InspectorHead'
import { LinkButton } from './LinkButton'
import { ManualLayout } from './ManualLayout'
import { ViewTags } from './ViewTags'
import { ViewTitle } from './ViewTitle'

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
  // with a model diff selected, its compare view
  const view = useLikeC4Model().findView(viewId)
  const edited = useIsViewEdited(viewId)
  const tab = useTab()
  const elementLook = useElementLook()
  if (!view) {
    return null
  }
  const description = view.description
  const nodes = [...view.nodes()].length
  const edges = [...view.edges()].length
  const viewOf = view.viewOf
  // only the tags of the specification can be added
  const canEditTags = edited && view.$model.tagsFromSpecification.length > 0
  const showsTags = canEditTags || view.tags.length > 0

  return (
    <DockBody padding="4" paddingTop="3">
      <StickyHead>
        <InspectorCaption>{viewKinds[view._type]}</InspectorCaption>
        <ViewTitle view={view} editable={edited} />
      </StickyHead>
      {!view.folder.isRoot && <FolderPath folder={view.folder} />}

      {(viewOf || view.hasManualLayout || showsTags) && (
        <Section>
          <FactList rowGap="2.5">
            {viewOf && (
              <Fact label="view of">
                {/* as "instance of" of a deployed instance */}
                <InlineButton
                  type="button"
                  onClick={() => tab.send({ type: 'inspector.show', subject: { type: 'element', fqn: viewOf.id } })}
                  paddingInlineEnd="1"
                  fontSize="sm"
                  lineHeight="sm"
                  fontWeight="medium"
                >
                  <ElementLabel look={elementLook(viewOf)}>
                    <styled.span truncate title={viewOf.title}>{viewOf.title}</styled.span>
                  </ElementLabel>
                </InlineButton>
              </Fact>
            )}
            {view.hasManualLayout && (
              <Fact label="layout">
                <ManualLayout viewId={view.id} editable={edited} />
              </Fact>
            )}
            {showsTags && (
              <Fact label="tags">
                {canEditTags ? <ViewTags view={view} /> : <Tags tags={view.tags} marginTop="0" />}
              </Fact>
            )}
          </FactList>
        </Section>
      )}

      {view._type === 'dynamic' && (
        <Section marginTop="2">
          <Wrap align="center" gap="3">
            <StartWalkthrough placement="inspector" />
            <ViewVariantSwitch />
          </Wrap>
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
    <Wrap
      as="nav"
      aria-label="Folder"
      align="center"
      gap="1"
      marginBottom="3"
      textStyle="caption"
      color="text.dimmed"
    >
      {folder.breadcrumbs.filter(f => !f.isRoot).map((f, i) => (
        <styled.span key={f.path} display="contents">
          {i > 0 && <span aria-hidden="true">/</span>}
          <HStack as="span" gap="1">
            {i === 0 && <IconFolder size={12} stroke={1.5} aria-hidden="true" />}
            {f.title}
          </HStack>
        </styled.span>
      ))}
    </Wrap>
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
      <Wrap gap="1.5">
        {links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
      </Wrap>
    </Section>
  )
}

/**
 * The view was laid out by hand, and the model changed since: what changed, and a way to compare
 * (when the diagram of the tab shows this view and can compare); while it compares, the top bar has its controls
 * and the left dock the drifts
 */
function DriftWarning({ view }: { view: LikeC4ViewModel }) {
  const tab = useTab()
  const [compare, compareOps] = useDiagramCompareLayout()
  const drifts = (view.isLayouted() ? view.$manual?.drifts : null) ?? []
  const canCompare = compare.isEnabled && compare.viewId === view.id
  const comparing = canCompare && compare.state === 'comparing'

  const startCompare = () => {
    if (canCompare && !comparing) {
      // Close the inspector to show the compare controls
      requestAnimationFrame(() => {
        tab.send({ type: 'inspector.toggle' })
      })
    }
    compareOps.toggleCompare()
  }

  return (
    <Section
      role="status"
      padding="2.5"
      borderRadius="sm"
      backgroundColor="status.warning.light"
      color="status.warning.light.text"
    >
      <HStack alignItems="flex-start" gap="2">
        <styled.span flex="none" display="inline-flex" paddingTop="0.5">
          <IconAlertTriangle size={16} stroke={1.5} aria-hidden="true" />
        </styled.span>
        <VStack alignItems="flex-start" gap="1" minWidth="0">
          <styled.div textStyle="control" fontWeight="medium">{driftText.title}</styled.div>
          <styled.p textStyle="caption" color="inherit" margin="0">
            {driftText.describe(drifts)}
          </styled.p>
          {canCompare && (
            <RecipeButton
              variant="outline"
              size="sm"
              marginTop="1.5"
              // the gray border of the variant is lost on the amber
              color="inherit"
              borderColor={{ base: 'status.warning.light.text/40', _hover: 'status.warning.light.text/70' }}
              aria-pressed={comparing}
              onClick={startCompare}
            >
              {comparing ? 'Stop comparing' : driftText.compare}
            </RecipeButton>
          )}
        </VStack>
      </HStack>
    </Section>
  )
}
