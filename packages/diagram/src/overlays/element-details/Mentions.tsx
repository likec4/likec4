import type { ElementModel } from '@likec4/core/model'
import type { ViewId } from '@likec4/core/types'
import type { ElementMentions } from './find-mentions'
import type { DetailsSubject } from './subject'
import { css } from '@likec4/styles/css'
import { Button } from '@mantine/core'
import { useMemo } from 'react'
import { ViewIcon } from '../../components/ViewIcon'
import { useEnabledFeatures } from '../../context/DiagramFeatures'
import { useDiagram } from '../../hooks/useDiagram'
import { useElementDetailsActorRef } from './actorContext'
import { findMentions } from './find-mentions'

const MentionButton = Button.withProps({
  variant: 'default',
  size: 'compact-xs',
  fz: 'xxs',
  maw: '100%',
})

const mentionTitle = css({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
})

/**
 * Returns null if nothing links to the element
 */
export function useMentions(element: ElementModel | null): ElementMentions | null {
  return useMemo(() => {
    const mentions = element && findMentions(element.$model, element.id)
    const hasMentions = !!mentions && Object.values(mentions).some(sources => sources.length > 0)
    return hasMentions ? mentions : null
  }, [element])
}

/**
 * Buttons to open the elements, deployment nodes and views that link to the element
 */
export function Mentions({ mentions, currentView }: { mentions: ElementMentions; currentView: ViewId }) {
  const { elements, deployments, views } = mentions
  const diagram = useDiagram()
  const detailsActor = useElementDetailsActorRef()
  const { enableNavigateTo } = useEnabledFeatures()

  const showDetails = (subject: DetailsSubject) => {
    diagram.overlays().send({ type: 'change.elementDetails', actorId: detailsActor.id, subject })
  }

  return (
    <>
      {elements.map(({ id, title }) => (
        <MentionButton
          key={`element:${id}`}
          title={id}
          onClick={() => showDetails({ type: 'element', element: id })}>
          <span className={mentionTitle}>{title}</span>
        </MentionButton>
      ))}
      {deployments.map(({ id, title }) => (
        <MentionButton
          key={`deployment:${id}`}
          title={id}
          onClick={() => showDetails({ type: 'deployment', deployment: id })}>
          <span className={mentionTitle}>{title}</span>
        </MentionButton>
      ))}
      {views.map(view => (
        <MentionButton
          key={`view:${view.id}`}
          title={view.id}
          leftSection={<ViewIcon type={view._type} size={12} />}
          disabled={!enableNavigateTo || view.id === currentView}
          onClick={() => diagram.navigateTo(view.id)}>
          <span className={mentionTitle}>{view.titleOrId}</span>
        </MentionButton>
      ))}
    </>
  )
}
