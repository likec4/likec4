import { selectDiagramSnapshot, selectEditToggle, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { IconLock, IconLockOpen2 } from '@tabler/icons-react'
import { shallowEqual } from 'fast-equals'
import { TextButton } from '../ui/buttons'

const selectToggle = selectDiagramSnapshot(selectEditToggle, shallowEqual)

/**
 * Edit mode of the diagram shown: unlocks it to move nodes and edges, with the layout tools at the top left
 * of the diagram (see `ShellCenter`). Changes are written to the sources.
 * Only with an editor (the dev server), and not while a walkthrough runs.
 */
export function EditToggle() {
  const diagram = useDiagram()
  const { available, disabled, editing } = useDiagramSelector(selectToggle)
  if (!available) {
    return null
  }
  const isActive = editing && !disabled
  return (
    <TextButton
      aria-pressed={editing}
      disabled={disabled}
      // editing writes to the sources: the warning surface, as the diagram's own toggle.
      // Not while it is unavailable: nothing can be edited then, and the tint would hide that
      {...isActive && { layerStyle: 'surface.warning' }}
      title={disabled
        ? 'Editing is not available in this mode'
        : editing
        ? 'Editing: changes are saved to the sources. Click to lock'
        : 'Edit the layout of this view'}
      css={{
        _disabled: { cursor: '[not-allowed]' },
        mdDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' },
        // the light tint is lost on the light canvas: a solid fill there
        ...isActive && {
          _light: {
            color: 'status.warning.filled.text',
            backgroundColor: {
              base: 'status.warning.filled',
              _hover: 'status.warning.filled.hover',
            },
          },
        },
      }}
      onClick={() => diagram.toggleFeature('ReadOnly')}
    >
      {editing ? <IconLockOpen2 size={16} stroke={1.5} /> : <IconLock size={16} stroke={1.5} />}
      {/* narrow: the icon only, the label stays for assistive technology */}
      <styled.span mdDown={{ srOnly: true }}>{editing ? 'Editing' : 'Edit'}</styled.span>
    </TextButton>
  )
}
