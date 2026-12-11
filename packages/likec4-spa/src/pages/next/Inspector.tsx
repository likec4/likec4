import type { Fqn, ProjectId } from '@likec4/core/types'
import { styled } from '@likec4/styles/jsx'
import { useProjectModel } from '../../hooks'
import { DockBody, RowLink, RowMeta, Section, SectionTitle } from './ui'

const Stat = styled('div', {
  base: {
    layerStyle: 'surface.sunken',
    borderRadius: 'sm',
    padding: '2',
  },
})

/**
 * Right dock: details of the selected element.
 */
export function Inspector({ fqn, projectId }: { fqn: Fqn; projectId: ProjectId }) {
  const model = useProjectModel()
  const element = model.findElement(fqn)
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
            <RowLink key={v.id} to="/project/$projectId/next/$viewId/" params={{ projectId, viewId: v.id }} search>
              <span>{v.titleOrId}</span>
              <RowMeta>{v._type}</RowMeta>
            </RowLink>
          ))}
        </Section>
      )}
    </DockBody>
  )
}
