import type { Fqn, ViewId } from '@likec4/core/types'
import { styled } from '@likec4/styles/jsx'
import { useCurrentViewId, useProjectModel } from '../../hooks'
import { DockBody, RowLink, RowMeta, Section, SectionTitle } from './ui'

const Stat = styled('div', {
  base: {
    layerStyle: 'surface.sunken',
    borderRadius: 'sm',
    padding: '2',
  },
})

/**
 * Inspector of the selected element
 */
export function ElementInspector({ fqn }: { fqn: Fqn }) {
  const element = useProjectModel().findElement(fqn)
  if (!element) {
    return null
  }
  const incoming = [...element.incoming()].length
  const outgoing = [...element.outgoing()].length
  const views = [...element.views()]
  const description = element.description

  return (
    <DockBody padding="4" paddingTop="3">
      <styled.header paddingRight="8" marginBottom="4">
        <styled.div textStyle="caption" color="text.dimmed">{element.kind}</styled.div>
        <styled.h1 textStyle="sectionTitle" color="text.heading">{element.title}</styled.h1>
        {element.technology && (
          <styled.div textStyle="caption" color="text.subtle" marginTop="1">
            {element.technology}
          </styled.div>
        )}
      </styled.header>

      {description.nonEmpty && (
        <Section>
          <SectionTitle>Description</SectionTitle>
          <styled.p textStyle="body" color="text" whiteSpace="pre-line">{description.text}</styled.p>
        </Section>
      )}

      <Section>
        <SectionTitle>Identifier</SectionTitle>
        <styled.code textStyle="caption" color="text" fontFamily="mono">{element.id}</styled.code>
      </Section>

      <Section display="grid" gridTemplateColumns="1fr 1fr" gap="2">
        <Stat>
          <SectionTitle marginBottom="0">Incoming</SectionTitle>
          <styled.div textStyle="count" color="text.heading">{incoming}</styled.div>
        </Stat>
        <Stat>
          <SectionTitle marginBottom="0">Outgoing</SectionTitle>
          <styled.div textStyle="count" color="text.heading">{outgoing}</styled.div>
        </Stat>
      </Section>

      {views.length > 0 && (
        <Section marginBottom="0">
          <SectionTitle>Appears in views</SectionTitle>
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
      )}
    </DockBody>
  )
}

const viewKinds = {
  element: 'Element view',
  deployment: 'Deployment view',
  dynamic: 'Dynamic view',
} as const

/**
 * Inspector of the current view: shown while no element is selected
 */
export function CurrentViewInspector() {
  const viewId = useCurrentViewId()
  return <ViewInspector viewId={viewId} />
}

export function ViewInspector({ viewId }: { viewId: ViewId }) {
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
      </styled.header>

      {description.nonEmpty && (
        <Section>
          <SectionTitle>Description</SectionTitle>
          <styled.p textStyle="body" color="text" whiteSpace="pre-line">{description.text}</styled.p>
        </Section>
      )}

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
