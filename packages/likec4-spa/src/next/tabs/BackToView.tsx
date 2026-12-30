import { styled } from '@likec4/styles/jsx'
import { IconChevronLeft } from '@tabler/icons-react'
import { selectTabSnapshot, useTab, useTabSelector } from '../state/ctx'
import { selectInspectorMode, selectOpenDoc } from '../state/tab.selectors'
import { RecipeButton } from '../ui/buttons'
import { Separator } from '../ui/Separator'

const selectBack = selectTabSnapshot(s => ({
  expanded: selectInspectorMode(s) === 'expanded',
  doc: selectOpenDoc(s)?.title ?? null,
  viewTitle: s.context.view.title ?? s.context.view.id,
}))

/**
 * The way back to the view of the tab, while a doc or the expanded inspector is in place of the diagram:
 * after the tabs, always in sight. It closes the doc, or collapses the inspector (as Escape does):
 * then it goes back to the doc, if one is under it
 */
export function BackToView() {
  const tab = useTab()
  const { expanded, doc, viewTitle } = useTabSelector(selectBack)
  if (!expanded && !doc) {
    return null
  }
  const target = expanded && doc ? doc : viewTitle
  return (
    <>
      <Separator aria-hidden marginInline="1" />
      <RecipeButton
        variant="outline"
        size="sm"
        flex="none"
        title={`Back to ${target}`}
        onClick={() => tab.send({ type: expanded ? 'inspector.collapse' : 'doc.close' })}
        style={{ maxWidth: 240 }}
      >
        <IconChevronLeft size={14} stroke={1.75} aria-hidden />
        <styled.span truncate>Back to {target}</styled.span>
      </RecipeButton>
    </>
  )
}
