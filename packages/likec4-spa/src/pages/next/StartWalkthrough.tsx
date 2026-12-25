import { useDiagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconPlayerPlayFilled } from '@tabler/icons-react'
import { selectTabSnapshot, useTabSelector } from './ctx'
import { selectIsCompareView, selectIsComparing, selectIsWalkthrough } from './tab.machine'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

const selectCanStart = selectTabSnapshot(s => {
  const view = s.context.view
  // the diagram has no walkthrough while it compares layouts, or shows a compare view of a model diff
  return view._type === 'dynamic' && view.edges.length > 0
    && !selectIsWalkthrough(s) && !selectIsComparing(s) && !selectIsCompareView(s)
})

/**
 * Starts the walkthrough of the tab's dynamic view; nothing for other views,
 * a dynamic view without steps, or while a walkthrough runs, or layouts or a model diff are compared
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
      alignSelf={inspector ? 'flex-start' : 'center'}
      {...!inspector && {
        title: 'Start the walkthrough of this view',
        // narrow: the icon only, the label stays for assistive technology
        css: { mdDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } },
      }}
      onClick={() => diagram.startWalkthrough()}
    >
      <IconPlayerPlayFilled size={inspector ? 12 : 11} />
      {inspector ? 'Start walkthrough' : <styled.span mdDown={{ srOnly: true }}>Start</styled.span>}
    </RecipeButton>
  )
}
