import type { StepPath } from '@likec4/core/types'
import { HStack, styled, Txt } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { IconChevronRight } from '@tabler/icons-react'
import { useEffect, useRef } from 'react'
import { useDiagram } from '../../../hooks/safeContext'
import { useOutlineHost } from './OutlineHost'
import { useSelectContext } from './StoreProvider'
import { findStep } from './tree'

const ActionButton = styled('button', button, { defaultProps: { type: 'button' } })

/**
 * Under the active step: goes to the next one, the last step finishes the walkthrough.
 * Inside a sub-flow the button has its color, as the number of the step does.
 */
export function ActiveStepActions() {
  const diagram = useDiagram()
  const { moveFocusRef, steps } = useOutlineHost()
  const ref = useRef<HTMLButtonElement>(null)
  const next = useSelectContext(s => s.next)
  // without the list the step ahead is not in sight
  const nextLabel = useSelectContext(s => {
    const step = steps === 'current' && s.next ? findStep(s.outlineTree, s.next)?.nodeProps : null
    return step ? step.label ?? `${step.source} → ${step.target}` : null
  })

  // The card of another step has another button: it takes over the focus of the one pressed
  useEffect(() => {
    if (moveFocusRef.current) {
      moveFocusRef.current = false
      ref.current?.focus({ preventScroll: true })
    }
  }, [moveFocusRef])

  const goTo = (step: StepPath) => {
    moveFocusRef.current = document.activeElement === ref.current
    diagram.walkthroughStep({ step })
  }

  return (
    <HStack css={{ marginTop: '3' }}>
      {next
        ? (
          <ActionButton
            ref={ref}
            variant="accent"
            size="sm"
            onClick={() => goTo(next)}
            css={{
              gap: '1',
              paddingInlineEnd: '1.5',
              '[data-flow] &': {
                // The color is translucent: composited over the panel, as the badge of the step
                background: '[linear-gradient(var(--seq-badge-bg), var(--seq-badge-bg)), {colors.surface.default}]',
                color: '[var(--seq-badge-fg)]',
                _hover: {
                  filter: '[brightness(1.1)]',
                },
              },
            }}
          >
            Next
            <IconChevronRight size={14} stroke={2} />
          </ActionButton>
        )
        : (
          <ActionButton ref={ref} variant="outline" size="sm" onClick={() => diagram.stopWalkthrough()}>
            Finish
          </ActionButton>
        )}
      {nextLabel && <Txt caption truncate title={nextLabel}>{nextLabel}</Txt>}
    </HStack>
  )
}
