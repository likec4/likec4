import { useDiagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconPlayerPlayFilled } from '@tabler/icons-react'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

/**
 * Starts the walkthrough of the tab's dynamic view; nothing for other views,
 * a dynamic view without steps, or while a walkthrough runs or layouts are compared
 *
 * - `inspector`: the main action of the view inspector (accent)
 * - `toolbar`: a small one in the top bar, seen whether the inspector is open or not (light)
 */
export function StartWalkthrough({ placement }: { placement: 'inspector' | 'toolbar' }) {
  const diagram = useDiagram()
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
      alignSelf={inspector ? 'flex-start' : 'center'}
      {...!inspector && { title: 'Start the walkthrough of this view' }}
      onClick={() => diagram.startWalkthrough()}
    >
      <IconPlayerPlayFilled size={inspector ? 12 : 11} />
      {inspector ? 'Start walkthrough' : 'Start'}
    </RecipeButton>
  )
}
