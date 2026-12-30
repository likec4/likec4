import { css, cx } from '@likec4/styles/css'
import { flowPresentation } from './presentation'
import { StepRow } from './StepRow'
import { useSelectContext } from './StoreProvider'
import { collectTrail, findStep } from './tree'

/**
 * Only the card of the step the walkthrough is on, in place of the list.
 * Inside a sub-flow it has the color of the sub-flow, as in the list; {@link ActiveTrail} says which one it is.
 */
export function CurrentStep() {
  const { step, flowType } = useSelectContext(s => ({
    step: findStep(s.outlineTree, s.activeStep),
    flowType: collectTrail(s.outlineTree, s.ancestors).at(-1)?.nodeProps.type ?? null,
  }))
  if (!step) {
    return null
  }
  return (
    <div
      className={cx(
        flowType && flowPresentation[flowType].paletteClass,
        css({
          width: '100%',
          minHeight: '0',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          paddingInlineStart: '2',
          paddingInlineEnd: '1',
          paddingBottom: '1',
        }),
      )}
      {...(flowType && { 'data-flow': true })}
      style={{
        ['--seq-badge-bg' as string]: flowType ? 'var(--colors-color-palette-text)' : 'var(--colors-primary-body)',
        ['--seq-badge-fg' as string]: flowType ? 'var(--colors-likec4-panel-bg)' : 'var(--colors-primary-text)',
      }}
    >
      {/* another step is another card, as in the list */}
      <StepRow key={step.value} node={step} recession={0} active />
    </div>
  )
}
