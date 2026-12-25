import { useModelDiffState } from '../../components/model-diff/state'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { DockHead, DockHeadButton } from './DockHead'
import { compareModes } from './model-diff'

/**
 * What the diagram shows of the views the model diff changes: the model before it, after it, or both.
 * Over the changes in the left dock; the menu of the diffs has it too, for when the dock is closed.
 */
export function DiffModeSwitch() {
  const { mode } = useModelDiffState()
  const { selectCompareMode } = useLikeC4ProjectContext()
  return (
    <DockHead role="group" aria-label="Model shown" backgroundColor="surface.sunken">
      {compareModes.map(({ value, label, hint }) => (
        <DockHeadButton
          key={value}
          // quieter than the tabs of the dock right above
          height="[22px]"
          title={hint}
          aria-pressed={value === mode}
          onClick={() => selectCompareMode(value)}
        >
          {label}
        </DockHeadButton>
      ))}
    </DockHead>
  )
}
