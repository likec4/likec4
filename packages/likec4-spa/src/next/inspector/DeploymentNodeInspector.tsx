import type { LikeC4Model } from '@likec4/core/model'
import type { DeploymentFqn } from '@likec4/core/types'
import { compareNatural } from '@likec4/core/utils'
import { MarkdownWithRefs, useLikeC4Model } from '@likec4/diagram'
import { VStack, Wrap } from '@likec4/styles/jsx'
import { entries } from 'remeda'
import { type ElementLook, useInstanceLook } from '../elements/element-look'
import { ElementRowLabel } from '../elements/ElementLabel'
import { ElementMark } from '../elements/ElementMark'
import { Tags } from '../elements/Tags'
import { useTab } from '../state/ctx'
import { useInspectorRefActions } from '../state/useInspectorRefActions'
import { StickyHead } from '../ui/dock'
import { RowButton, RowList } from '../ui/rows'
import { Fact, FactList, FactText } from '../ui/sections'
import { DeployedTo } from './DeployedTo'
import { EditableContent, EditTabs } from './EditTabs'
import { CollapsibleSection, Metadata, TitledSection } from './ElementInspector'
import { useEditableDeploymentNode } from './hooks'
import { Identifier, InspectorBody, InspectorDescription, InspectorHead, InspectorOverview } from './InspectorHead'
import { DeploymentViews } from './InstanceInspector'
import { KindValue } from './KindValue'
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
  const editableNode = useEditableDeploymentNode(fqn)
  const node = model.deployment.findNode(fqn)
  if (!node) {
    return null
  }

  const look = (of: LikeC4Model.DeploymentElement): ElementLook =>
    of.isInstance() ? instanceLook(of) : { shape: of.shape, fill: model.$styles.colors(of.color).elements.fill }
  const technologies = node.technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const parent = node.parent
  // not on the page: there the diagram is not in sight
  const editable = expanded ? null : editableNode
  const inside = [...node.children()]
  const metadata = entries(node.metadata).sort(([a], [b]) => compareNatural(a, b))
  const showNode = (above: LikeC4Model.DeploymentNode) => {
    tab.send({ type: 'inspector.show', subject: { type: 'deploymentNode', fqn: above.id } })
  }

  return (
    <InspectorBody expanded={expanded}>
      <StickyHead divided={!!editable}>
        {/* where the page is: the deployment nodes above lead up */}
        {expanded && <Parents parents={[...node.ancestors()].reverse()} onShow={showNode} />}
        <InspectorHead
          caption="Deployment node"
          mark={<ElementMark element={node} fill={look(node).fill} />}
          title={node.title}
          identifier={<Identifier>{node.id}</Identifier>}
          expanded={expanded}
        />
        {editable && <EditTabs />}
      </StickyHead>

      <EditableContent node={editable}>
        <InspectorOverview
          aside={node.links.length > 0 && (
            <TitledSection title="Links" count={node.links.length}>
              <Wrap gap="1.5">
                {node.links.map((link, i) => <LinkButton key={`${link.url}-${i}`} link={link} />)}
              </Wrap>
            </TitledSection>
          )}
          // the kind first, as of an element
          facts={
            <FactList rowGap="2.5">
              <Fact label="kind">
                <KindValue kind={node.kind} />
              </Fact>
              {parent && (
                <Fact label="part of">
                  <DeployedTo of={node} onShow={showNode} />
                </Fact>
              )}
              {/* a page says what the node has not, too (`empty`); a dock leaves it out */}
              {(expanded || technologies.length > 0) && (
                <Fact label="technology">
                  {technologies.length > 0 && <FactText>{technologies.join(', ')}</FactText>}
                </Fact>
              )}
              {(expanded || node.tags.length > 0) && (
                <Fact label="tags">
                  {node.tags.length > 0 && <Tags tags={node.tags} marginTop="0" />}
                </Fact>
              )}
            </FactList>
          }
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
                    caption={[child.isInstance() ? 'instance' : null, child.kind, child.technology].filter(Boolean)
                      .join(
                        ' · ',
                      )}
                  />
                </RowButton>
              ))}
            </RowList>
          </TitledSection>
        )}

        <DeploymentViews of={node} />
      </EditableContent>
    </InspectorBody>
  )
}
