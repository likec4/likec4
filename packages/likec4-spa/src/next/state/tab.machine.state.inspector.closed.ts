import { machine } from './tab.machine.setup'
import { revealElement, showPicked } from './tab.machine.state.inspector.shared'

/**
 * No inspector. What the user picks opens it floating over the diagram; its toggle pins it
 */
export const closed = machine.createStateConfig({
  on: {
    'inspector.toggle': 'pinned',
    'diagram.nodePicked': {
      target: 'peek',
      actions: showPicked(),
    },
    'diagram.edgeClick': {
      guard: 'edges are clickable',
      target: 'peek',
      actions: showPicked(),
    },
    'diagram.openElementDetails': {
      target: 'peek',
      actions: showPicked(),
    },
    'element.reveal': {
      target: 'peek',
      actions: revealElement(),
    },
  },
})
