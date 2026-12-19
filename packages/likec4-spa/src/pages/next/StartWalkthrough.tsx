import { useDiagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconPlayerPlayFilled } from '@tabler/icons-react'
import { selectTabSnapshot, useTabSelector } from './ctx'
import { selectIsWalkthrough } from './tab.machine'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

const selectCanStart = selectTabSnapshot(s => {
  const view = s.context.view
  return view._type === 'dynamic' && view.edges.length > 0 && !selectIsWalkthrough(s)
})

/**
 * Starts the walkthrough of the tab's dynamic view; nothing for other views,
 * a dynamic view without steps, or while a walkthrough runs
 *
 * - `inspector`: the main action of the view inspector (accent)
 * - `toolbar`: a small one in the top bar, seen whether the inspector is open or not (light)
 */
export function StartWalkthrough({ placement }: { placement: 'inspector' | 'toolbar' }) {
  const diagram = useDiagram()
  const canStart = useTabSelector(selectCanStart)
  if (!canStart) {
    return null
  }
  const inspector = placement === 'inspector'
  return (
    <RecipeButton
      type="button"
      variant={inspector ? 'accent' : 'light'}
      size={inspector ? 'md' : 'sm'}
      display="inline-flex"
      alignItems="center"
      flex="none"
      gap="1.5"
      // in the top bar, on the line of the text buttons beside it: no optical lift of the label
      // (the recipe's 1px puts the capital and the tall t of "Start" above the middle)
      {...!inspector && { paddingBlockEnd: '0' }}
      alignSelf={inspector ? 'flex-start' : 'center'}
      {...!inspector && { title: 'Start the walkthrough of this view' }}
      onClick={() => diagram.startWalkthrough()}
    >
      <IconPlayerPlayFilled size={inspector ? 12 : 11} />
      {inspector ? 'Start walkthrough' : 'Start'}
    </RecipeButton>
  )
}
