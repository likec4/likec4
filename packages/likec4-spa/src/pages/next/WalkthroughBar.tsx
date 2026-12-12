import { dynamicViewFlow, isDynamicView } from '@likec4/core'
import { extractViewTitleFromPath } from '@likec4/core/model'
import { selectDiagramContext, useDiagram, useDiagramSelector, ViewIcon } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconChevronLeft, IconChevronRight, IconPlayerStopFilled } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { IconButton } from './ui'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

const selectWalkthrough = selectDiagramContext(s => {
  const walkthrough = s.activeWalkthrough
  if (!walkthrough || !isDynamicView(s.view)) {
    return null
  }
  const flow = dynamicViewFlow(s.view)
  // the same steps as the outline: collapsed sub-flows are skipped
  const { prev, next } = flow.prevAndNext(walkthrough.stepId, ({ id }) => s.collapsedSequenceFlows[id] ?? false)
  return {
    view: { id: s.view.id, _type: s.view._type },
    title: extractViewTitleFromPath(s.view.title ?? s.view.id),
    stepNum: s.xyedges.find(e => e.data.id === walkthrough.stepId)?.data.stepnum ?? 1,
    stepCount: flow.stepsCount,
    prev,
    next,
  }
}, deepEqual)

/**
 * The top bar while a walkthrough runs, in place of the tabs: the view, the step it is on,
 * previous and next, and Stop (the steps themselves are in the left dock).
 * A panel, unlike the rest of the top bar: it stays readable over the diagram moved under it.
 */
export function WalkthroughBar() {
  const diagram = useDiagram()
  const walkthrough = useDiagramSelector(selectWalkthrough)
  if (!walkthrough) {
    return null
  }
  const { view, title, stepNum, stepCount, prev, next } = walkthrough

  return (
    <styled.div
      role="toolbar"
      aria-label="Walkthrough"
      display="flex"
      alignItems="center"
      gap="1"
      minWidth="0"
      alignSelf="center"
      height="[40px]"
      paddingInline="1.5"
      layerStyle="surface.panel"
      pointerEvents="auto"
    >
      <ViewIcon view={view} colored size={15} />
      <styled.span textStyle="control" fontWeight="medium" truncate maxWidth="[240px]" marginInline="1.5">
        {title}
      </styled.span>
      <styled.span aria-hidden flex="none" width="[1px]" height="[16px]" marginInline="1" bg="border.subtle" />
      <IconButton
        aria-label="Previous step"
        disabled={!prev}
        onClick={() => prev && diagram.walkthroughStep({ step: prev })}
      >
        <IconChevronLeft size={16} stroke={1.5} />
      </IconButton>
      <styled.span
        aria-live="polite"
        textStyle="caption"
        minWidth="[52px]"
        textAlign="center"
        fontVariantNumeric="tabular-nums"
        color="text.dimmed"
      >
        <styled.b fontWeight="medium" color="text">{stepNum}</styled.b> / {stepCount}
      </styled.span>
      <RecipeButton
        type="button"
        variant="accent"
        size="sm"
        display="inline-flex"
        alignItems="center"
        gap="1"
        paddingInlineEnd="1.5"
        disabled={!next}
        onClick={() => next && diagram.walkthroughStep({ step: next })}
      >
        Next
        <IconChevronRight size={14} stroke={2} />
      </RecipeButton>
      <RecipeButton
        type="button"
        size="sm"
        display="inline-flex"
        alignItems="center"
        gap="1.5"
        marginInlineStart="1"
        onClick={() => diagram.stopWalkthrough()}
      >
        <IconPlayerStopFilled size={11} />
        Stop
      </RecipeButton>
    </styled.div>
  )
}
