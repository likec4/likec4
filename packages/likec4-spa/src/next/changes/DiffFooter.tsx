import { HStack } from '@likec4/styles/jsx'
import { IconPlayerStopFilled } from '@tabler/icons-react'
import { RecipeButton } from '../ui/buttons'
import { useSelectDiff } from './model-diff'

/**
 * Under the content of the left dock while a model diff is selected, in both of its tabs: leaves the diff.
 * The menu of the diffs in the top bar has it too, for when the dock is closed.
 */
export function DiffFooter() {
  const selectDiff = useSelectDiff()
  return (
    <HStack
      flex="none"
      justify="flex-end"
      padding="1.5"
      borderTopWidth="default"
      borderTopStyle="solid"
      borderColor="border.subtle"
    >
      <RecipeButton
        type="button"
        size="sm"
        onClick={() => selectDiff(null)}
      >
        <IconPlayerStopFilled size={11} />
        Stop comparing
      </RecipeButton>
    </HStack>
  )
}
