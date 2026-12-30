import type { LikeC4Model } from '@likec4/core/model'
import type { DeploymentFqn } from '@likec4/core/types'
import { compareNatural } from '@likec4/core/utils'
import { MarkdownWithRefs, useLikeC4Model, ViewIcon } from '@likec4/diagram'
import { HStack, styled, VStack, Wrap } from '@likec4/styles/jsx'
import { IconCornerDownRight } from '@tabler/icons-react'
import { entries } from 'remeda'
import { useElementLook, useInstanceLook } from '../elements/element-look'
import { ElementLabel } from '../elements/ElementLabel'
import { ElementMark } from '../elements/ElementMark'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { InlineButton } from '../ui/buttons'
import { StickyHead } from '../ui/dock'
import { RowLink, RowList, RowText } from '../ui/rows'
import { Fact, FactList, FactText } from '../ui/sections'
import { Hidden } from '../ui/visible-or-hidden'
import { DeployedTo } from './DeployedTo'
import {
  CollapsibleSection,
  Metadata,
  SectionEditDeploymentStyles,
  SectionRelationships,
  TitledSection,
} from './ElementInspector'
import { Identifier, InspectorBody, InspectorDescription, InspectorHead, InspectorOverview } from './InspectorHead'
import { KindValue } from './KindValue'
import { LinkButton } from './LinkButton'
import { Parents } from './Parents'

/**
 * Inspector of a deployed instance: the element it is an instance of, where it is deployed, and what it is.
 * An instance has what its element has, unless it sets its own: what comes from the element is marked (`Inherited`).
 * Its relationships are the element's, so they come last.
 */
export function InstanceInspector({ fqn, expanded = false }: {
  fqn: DeploymentFqn
  /** The inspector is expanded on the instance (see `ExpandedElement`) */
  expanded?: boolean
}) {
  // not the model of the project: with a model diff selected, what it adds is here too
  const model = useLikeC4Model()
  const instance = model.deployment.findInstance(fqn)
  if (!instance) {
    return null
  }
  return <Instance instance={instance} expanded={expanded} />
}

function Instance({ instance, expanded }: { instance: LikeC4Model.DeployedInstance; expanded: boolean }) {
  const tab = useTab()
  const look = useInstanceLook()(instance)
  const elementLook = useElementLook()
  const element = instance.element
  // what the instance sets itself: the rest it has from its element
  const own = instance.$instance
  const technologies = instance.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const showNode = (node: LikeC4Model.DeploymentNode) => {
    tab.send({ type: 'inspector.show', subject: { type: 'deploymentNode', fqn: node.id } })
  }

  return (
    <InspectorBody expanded={expanded}>
      {/* where the page is: the deployment nodes above lead up, and scroll away with it */}
      {expanded && <Parents parents={[...instance.ancestors()].reverse()} onShow={showNode} />}
      <StickyHead>
        <InspectorHead
          mark={<ElementMark element={instance} fill={look.fill} />}
          title={instance.title}
          identifier={<Identifier>{instance.id}</Identifier>}
          expanded={expanded}
        />
      </StickyHead>

      <InspectorOverview
        aside={instance.links.length > 0 && (
          <TitledSection
            title="Links"
            count={instance.links.length}
            action={own.links == null && <Inherited from={element} />}
          >
            <Wrap gap="1.5">
              {instance.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
            </Wrap>
          </TitledSection>
        )}
        facts={
          <FactList rowGap="2.5">
            <Fact label="instance of">
              {/* as the ends of a relationship: the element by its shape and name */}
              <InlineButton
                type="button"
                onClick={() => tab.send({ type: 'inspector.show', subject: { type: 'element', fqn: element.id } })}
                paddingInlineEnd="1"
                fontSize="sm"
                lineHeight="sm"
                fontWeight="medium"
                dimmed
              >
                <ElementLabel look={elementLook(element)}>
                  <styled.span truncate title={element.title}>{element.title}</styled.span>
                </ElementLabel>
              </InlineButton>
            </Fact>
            {/* of its element: an instance has no kind of its own */}
            <Fact label="kind">
              <KindValue kind={instance.kind} />
            </Fact>
            <Fact label="deployed to">
              <DeployedTo of={instance} onShow={showNode} />
            </Fact>
            {technologies.length > 0 && (
              <Fact label="technology">
                <HStack as="span" display="inline-flex" gap="1.5" alignItems="flex-start">
                  <FactText>{technologies.join(', ')}</FactText>
                  {own.technology == null && <Inherited from={element} />}
                </HStack>
              </Fact>
            )}
            <InstanceTags instance={instance} />
          </FactList>
        }
      >
        {(instance.hasSummary || instance.description.nonEmpty) && (
          <InstanceDescription instance={instance} expanded={expanded} />
        )}
      </InspectorOverview>

      {/* as in the inspector of an element: not on its page, where the diagram is not in sight */}
      <Hidden when={expanded}>
        <SectionEditDeploymentStyles fqn={instance.id} />
      </Hidden>

      <InstanceMetadata instance={instance} />

      <DeploymentViews of={instance} />

      {/* the relationships of the model: an instance has those of its element */}
      <SectionRelationships element={element} wide={expanded} title={`Relationships of ${element.title}`} />
    </InspectorBody>
  )
}

/**
 * Marks what an instance has from its element: a sign after the value, the element is named in its tooltip.
 * On the first line of the value, whatever its text style is
 */
function Inherited({ from }: { from: LikeC4Model.Element }) {
  const label = `From ${from.title}`
  return (
    <InheritedSign role="img" aria-label={label} title={label}>
      <IconCornerDownRight size={14} stroke={1.75} aria-hidden />
    </InheritedSign>
  )
}

const InheritedSign = styled('span', {
  base: {
    display: 'inline-flex',
    flex: 'none',
    alignItems: 'center',
    height: '[1lh]',
    color: 'text.dimmed',
  },
})

/** A fact of the instance: its tags, then those it has from its element */
function InstanceTags({ instance }: { instance: LikeC4Model.DeployedInstance }) {
  const own: ReadonlyArray<string> = instance.$instance.tags ?? []
  const inherited = instance.element.tags.filter(tag => !own.includes(tag))
  if (own.length === 0 && inherited.length === 0) {
    return null
  }
  return (
    <Fact label="tags">
      <VStack gap="1.5" alignItems="flex-start">
        <Tags tags={own} marginTop="0" />
        {inherited.length > 0 && (
          <HStack gap="2" flexWrap="wrap">
            <Tags tags={inherited} marginTop="0" />
            <Inherited from={instance.element} />
          </HStack>
        )}
      </VStack>
    </Fact>
  )
}

/** The summary and the description: the instance's own, or its element's */
function InstanceDescription({ instance, expanded }: {
  instance: LikeC4Model.DeployedInstance
  expanded: boolean
}) {
  const refActions = useInspectorRefActions()
  if (!instance.hasSummary && !instance.description.nonEmpty) {
    return null
  }
  const own = instance.$instance
  const inherited = own.summary == null && own.description == null
  return (
    <InspectorDescription expanded={expanded}>
      {/* the sign of what is inherited at the end of the first line */}
      <HStack gap="2" alignItems="flex-start">
        <VStack gap="2" alignItems="stretch" flex="1" minWidth="0">
          {instance.hasSummary && <MarkdownWithRefs value={instance.summary} refActions={refActions} />}
          {instance.description.nonEmpty && (
            // the summary tells the gist: the full description is a click away
            instance.hasSummary
              ? (
                <CollapsibleSection what="description">
                  <MarkdownWithRefs value={instance.description} refActions={refActions} />
                </CollapsibleSection>
              )
              : <MarkdownWithRefs value={instance.description} refActions={refActions} />
          )}
        </VStack>
        {inherited && <Inherited from={instance.element} />}
      </HStack>
    </InspectorDescription>
  )
}

/** The metadata of the instance replaces the metadata of its element as a whole */
function InstanceMetadata({ instance }: { instance: LikeC4Model.DeployedInstance }) {
  const metadata = entries(instance.metadata).sort(([a], [b]) => compareNatural(a, b))
  if (metadata.length === 0) {
    return null
  }
  return (
    <TitledSection
      title="Metadata"
      count={metadata.length}
      action={instance.$instance.metadata == null && <Inherited from={instance.element} />}
    >
      <Metadata metadata={metadata} />
    </TitledSection>
  )
}

/** The deployment views that show a deployed instance, or a deployment node */
export function DeploymentViews({ of }: { of: LikeC4Model.DeploymentElement }) {
  const tab = useTab()
  const views = [...of.views()]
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
              const newTab = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey
              tab.send({ type: 'diagram.navigateTo', viewId: v.id, ...newTab && { newTab } })
            }}
            search>
            <ViewIcon view={{ id: v.id, type: v._type }} colored size={15} />
            <RowText flex="1">
              <span>{v.titleOrId}</span>
            </RowText>
          </RowLink>
        ))}
      </RowList>
    </TitledSection>
  )
}
