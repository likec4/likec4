import { HStack } from '@likec4/styles/jsx'
import { RecipeButton } from '../ui/buttons'

/**
 * Under a changed field of a view: writes the change to the source, or drops it
 *
 * @param applying the change is written, and the view has not come back with it yet
 */
export function ApplyRevert({ applying, disabled = false, onApply, onRevert }: {
  applying: boolean
  /** What is in the field can not be written */
  disabled?: boolean
  onApply: () => void
  onRevert: () => void
}) {
  return (
    <HStack gap="1.5">
      <RecipeButton variant="accent" size="sm" disabled={applying || disabled} onClick={onApply}>
        {applying ? 'Applying…' : 'Apply'}
      </RecipeButton>
      {/* also while it applies: the write may fail */}
      <RecipeButton variant="outline" size="sm" onClick={onRevert}>
        Revert
      </RecipeButton>
    </HStack>
  )
}
