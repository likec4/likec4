import type { LikeC4Model } from '@likec4/core/model'
import type { DeploymentFqn } from '@likec4/core/types'
import { compareNatural } from '@likec4/core/utils'
import { MarkdownWithRefs, useLikeC4Model } from '@likec4/diagram'
import { HStack, styled, VStack, Wrap } from '@likec4/styles/jsx'
import { entries } from 'remeda'
import { type ElementLook, useInstanceLook } from '../elements/element-look'
import { ElementRowLabel } from '../elements/ElementLabel'
import { ElementMark } from '../elements/ElementMark'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { DockBody, StickyHead } from '../ui/dock'
import { RowButton, RowList } from '../ui/rows'
import { Fact, FactList, FactText } from '../ui/sections'
import { DeployedTo } from './DeployedTo'
import { CollapsibleSection, Metadata, TitledSection } from './ElementInspector'
import { InspectorBody, InspectorDescription, InspectorHead, InspectorOverview } from './InspectorHead'
import { DeploymentViews } from './InstanceInspector'
import { LinkButton } from './LinkButton'
import { Parents } from './Parents'

/**
 * Inspector of a deployment node: what it is, where it is, and what is deployed in it
 * (the nodes and the instances right inside it: each shows in the inspector).
 */
export function DeploymentNodeInspector({ fqn, expanded = false }: {
  fqn: DeploymentFqn
  /** The inspector is expanded on the node (see `ExpandedElement`) */
  expanded?: boolean
}) {
  // not the model of the project: with a model diff selected, what it adds is here too
  const model = useLikeC4Model()
  const tab = useTab()
  const refActions = useInspectorRefActions()
  const instanceLook = useInstanceLook()
  const node = model.deployment.findNode(fqn)
  if (!node) {
    return null
  }

  const look = (of: LikeC4Model.DeploymentElement): ElementLook =>
    of.isInstance() ? instanceLook(of) : { shape: of.shape, fill: model.$styles.colors(of.color).elements.fill }
  const technologies = node.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const parent = node.parent
  const inside = [...node.children()]
  const metadata = entries(node.metadata).sort(([a], [b]) => compareNatural(a, b))
  const showNode = (above: LikeC4Model.DeploymentNode) => {
    tab.send({ type: 'inspector.show', subject: { type: 'deploymentNode', fqn: above.id } })
  }

  return (
    <InspectorBody expanded={expanded}>
      {/* where the page is: the deployment nodes above lead up, and scroll away with it */}
      {expanded && <Parents parents={[...node.ancestors()].reverse()} onShow={showNode} />}
      <StickyHead>
        <InspectorHead
          mark={<ElementMark element={node} fill={look(node).fill} />}
          title={node.title}
          caption={node.kind}
          id={node.id}
          expanded={expanded}
        />
        {/* expanded, the caption of the head ends with it */}
        {!expanded && (
          <styled.div
            aria-label="Identifier"
            marginTop="2"
            textStyle="caption"
            fontFamily="mono"
            overflowWrap="anywhere"
          >
            {node.id}
          </styled.div>
        )}
      </StickyHead>

      <InspectorOverview
        aside={node.links.length > 0 && (
          <TitledSection title="Links" count={node.links.length}>
            <Wrap gap="1.5">
              {node.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
            </Wrap>
          </TitledSection>
        )}
        // the kind is in the caption of the head: among the facts only on the expanded page, as of an element
        facts={(expanded || parent || technologies.length > 0 || node.tags.length > 0) && (
          <FactList rowGap="2.5">
            {expanded && (
              <Fact label="kind">
                <FactText>{node.kind}</FactText>
              </Fact>
            )}
            {parent && (
              <Fact label="in">
                <DeployedTo of={node} onShow={showNode} />
              </Fact>
            )}
            {technologies.length > 0 && (
              <Fact label="technology">
                <FactText>{technologies.join(', ')}</FactText>
              </Fact>
            )}
            {node.tags.length > 0 && (
              <Fact label="tags">
                <Tags tags={node.tags} marginTop="0" />
              </Fact>
            )}
          </FactList>
        )}
      >
        {(node.hasSummary || node.description.nonEmpty) && (
          <InspectorDescription expanded={expanded}>
            <VStack gap="2" alignItems="stretch">
              {node.hasSummary && <MarkdownWithRefs value={node.summary} refActions={refActions} />}
              {node.description.nonEmpty && (
                // the summary tells the gist: the full description is a click away
                node.hasSummary
                  ? (
                    <CollapsibleSection what="description">
                      <MarkdownWithRefs value={node.description} refActions={refActions} />
                    </CollapsibleSection>
                  )
                  : <MarkdownWithRefs value={node.description} refActions={refActions} />
              )}
            </VStack>
          </InspectorDescription>
        )}
      </InspectorOverview>

      {metadata.length > 0 && (
        <TitledSection title="Metadata" count={metadata.length}>
          <Metadata metadata={metadata} />
        </TitledSection>
      )}

      {inside.length > 0 && (
        <TitledSection divided title="Inside" count={inside.length}>
          <RowList>
            {inside.map(child => (
              <RowButton
                key={child.id}
                alignItems="flex-start"
                onClick={() =>
                  tab.send({
                    type: 'inspector.show',
                    subject: { type: child.isInstance() ? 'instance' : 'deploymentNode', fqn: child.id },
                  })}
              >
                <ElementRowLabel
                  look={look(child)}
                  name={child.title}
                  caption={[child.isInstance() ? 'instance' : null, child.kind, child.technology].filter(Boolean).join(
                    ' · ',
                  )}
                />
              </RowButton>
            ))}
          </RowList>
        </TitledSection>
      )}

      <DeploymentViews of={node} />
    </InspectorBody>
  )
}
