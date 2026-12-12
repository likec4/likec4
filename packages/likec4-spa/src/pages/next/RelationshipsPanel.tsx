import { RelationshipsBrowser } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useTabSelector } from './shell.ctx'
import { selectRelationshipsBrowser } from './tab.machine'

const Panel = styled('section', {
  base: {
    layerStyle: 'surface.panel',
    position: 'absolute',
    inset: '0',
    overflow: 'hidden',
    pointerEvents: 'auto',
  },
})

/**
 * The relationships browser of the tab, over the diagram in the free center.
 * The tab runs it; its close button and what it asks of the diagram go to the tab.
 */
export function RelationshipsPanel() {
  const browser = useTabSelector(selectRelationshipsBrowser, Object.is)
  if (!browser) {
    return null
  }
  return (
    <Panel aria-label="Relationships">
      <RelationshipsBrowser key={browser.sessionId} actorRef={browser} />
    </Panel>
  )
}
