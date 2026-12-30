import { useDiagramCompareLayout } from '@likec4/diagram'
import { styled, VStack, Wrap } from '@likec4/styles/jsx'
import { RecipeButton } from '../ui/buttons'
import { Section, SectionTitle } from '../ui/sections'
import { applyLatestState } from './apply-latest'

/**
 * At the end of the drifts in the left dock, while the diagram compares its manual layout with the latest one:
 * what to do about them. The changes of the model are applied to the manual layout, whichever of the two
 * is shown (the user goes back and forth between them, and agrees here), or the manual layout is deleted.
 * With an editor only. A section as the lists above it, under a line: the drifts have colors enough
 * (their tags, the frames on the diagram), an alert on top of them is too much.
 * Its place is the end of a column as tall as its `DockBody` (with a padding of 3): at the bottom of the dock,
 * and it sticks there while a longer list scrolls under it.
 * The menu of the manual layout in the top bar has both too, for when the dock is closed.
 */
export function ManualLayoutActions() {
  const [compare, ops] = useDiagramCompareLayout()
  if (!compare.isEnabled || !compare.hasEditor) {
    return null
  }
  const { disabled, hint } = applyLatestState(compare)
  return (
    <Section
      aria-label="Manual layout"
      // at the bottom of the dock, also under a short list (the column around it is as tall as the dock)
      marginTop="auto"
      paddingTop="4"
      borderTopWidth="default"
      borderTopStyle="solid"
      borderColor="border.subtle"
      // It ends the list, and stays in sight where the list is longer than the dock: at its bottom,
      // on the surface of the dock, over the padding of the body (3) on the sides and below
      position="sticky"
      bottom="0"
      zIndex="1"
      marginBottom="-3"
      marginInline="-3"
      paddingInline="3"
      paddingBottom="3"
      backgroundColor="surface.default"
      // not a row of the drifts: a click here deselects nothing
      onClick={e => e.stopPropagation()}
    >
      <SectionTitle>Manual layout</SectionTitle>
      <VStack alignItems="flex-start" gap="3">
        <styled.p textStyle="caption" color="text.dimmed" margin="0">{hint}.</styled.p>
        <Wrap gap="1.5">
          <RecipeButton variant="accent" disabled={disabled} onClick={() => ops.applyLatestToManual()}>
            Apply changes
          </RecipeButton>
          <RecipeButton
            variant="outline"
            title="The view goes back to the auto layout"
            onClick={() => ops.resetManualLayout()}
          >
            Delete manual layout
          </RecipeButton>
        </Wrap>
        {/* neither is in the undo history of the editor */}
        <styled.p textStyle="caption" color="text.dimmed" margin="0">
          You can’t undo these actions. Commit <code>{compare.viewId}.likec4.snap</code> first.
        </styled.p>
      </VStack>
    </Section>
  )
}
