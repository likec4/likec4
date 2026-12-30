import { selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { shallowEqual } from 'fast-equals'
import { IconButton } from '../ui/buttons'

const selectHistory = selectDiagramContext(
  ({ navigationHistory: { currentIndex, history } }) => ({
    canGoBack: currentIndex > 0,
    canGoForward: currentIndex < history.length - 1,
  }),
  shallowEqual,
)

/**
 * Back and forward through the views shown in the active tab (each tab has its own history)
 */
export function HistoryButtons() {
  const diagram = useDiagram()
  const { canGoBack, canGoForward } = useDiagramSelector(selectHistory)
  return (
    <>
      <IconButton aria-label="Back" disabled={!canGoBack} onClick={() => diagram.navigate('back')}>
        <IconChevronLeft size={16} stroke={1.5} />
      </IconButton>
      <IconButton aria-label="Forward" disabled={!canGoForward} onClick={() => diagram.navigate('forward')}>
        <IconChevronRight size={16} stroke={1.5} />
      </IconButton>
    </>
  )
}
