import { styled } from '@likec4/styles/jsx'
import { IconChevronLeft } from '@tabler/icons-react'
import { selectTabSnapshot, useTab, useTabSelector } from '../state/ctx'
import { selectInspectorMode } from '../state/tab.selectors'
import { RecipeButton } from '../ui/buttons'
import { Separator } from '../ui/Separator'

const selectBack = selectTabSnapshot(s => ({
  expanded: selectInspectorMode(s) === 'expanded',
  viewTitle: s.context.view.title ?? s.context.view.id,
}))

/**
 * The way back to the view of the tab, while its inspector is expanded in place of the diagram:
 * after the tabs, always in sight. It collapses the inspector (as Escape does)
 */
export function BackToView() {
  const tab = useTab()
  const { expanded, viewTitle } = useTabSelector(selectBack)
  if (!expanded) {
    return null
  }
  return (
    <>
      <Separator aria-hidden marginInline="1" />
      <RecipeButton
        type="button"
        variant="outline"
        size="sm"
        flex="none"
        maxWidth="[240px]"
        title={`Back to ${viewTitle}`}
        onClick={() => tab.send({ type: 'inspector.collapse' })}
      >
        <IconChevronLeft size={14} stroke={1.75} aria-hidden />
        <styled.span truncate>Back to {viewTitle}</styled.span>
      </RecipeButton>
    </>
  )
}
