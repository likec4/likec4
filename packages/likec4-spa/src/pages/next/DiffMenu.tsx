import type { DiffSummary } from '@likec4/core/types'
import { styled } from '@likec4/styles/jsx'
import { Menu, MenuDivider, MenuDropdown, MenuItem, MenuLabel, MenuTarget } from '@mantine/core'
import { useStore } from '@nanostores/react'
import { IconChevronDown, IconGitCompare } from '@tabler/icons-react'
import { useModelDiffState } from '../../components/model-diff/state'
import { menuLabelClass, menuRowClass } from '../../components/view-page/menu-styles'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { selectTabSnapshot, useTabSelector } from './ctx'
import { MenuRadioItem } from './MenuRadioItem'
import { compareModes, useSelectDiff } from './model-diff'
import { selectIsComparing, selectIsWalkthrough } from './tab.machine'
import { TextButton } from './ui'

const selectBusy = selectTabSnapshot(s => selectIsWalkthrough(s) || selectIsComparing(s))

const viewsChanged = ({ views }: DiffSummary) => {
  switch (views.length) {
    case 0:
      return 'Changes no views'
    case 1:
      return 'Changes 1 view'
    default:
      return `Changes ${views.length} views`
  }
}

/**
 * The model diffs of the project (the `diff` blocks of the sources), in the top bar: selects the one to compare
 * the model with, and what of it to show. The selected diff is of the project, for all its views and tabs;
 * what it changes is in the left dock (`ModelDiffChanges`).
 * Nothing in a project without diffs, or while a walkthrough runs or layouts are compared.
 */
export function DiffMenu() {
  const { $diffs, selectCompareMode } = useLikeC4ProjectContext()
  const diffs = useStore($diffs)
  const { diffId, mode } = useModelDiffState()
  const selectDiff = useSelectDiff()
  const busy = useTabSelector(selectBusy)
  if (diffs.length === 0 || busy) {
    return null
  }
  const active = diffs.find(d => d.id === diffId) ?? null
  const label = active ? active.title ?? active.id : 'Diffs'

  return (
    <Menu position="bottom-end" width={260}>
      <MenuTarget>
        <TextButton
          aria-pressed={active !== null}
          // narrow: the icon only, the name stays
          aria-label={active ? `Diffs: ${label}` : label}
          title={active ? `Compared with “${label}”` : 'Compare the model with a diff'}
          css={{ smDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } }}
        >
          <IconGitCompare size={16} stroke={1.5} />
          <styled.span truncate maxWidth="[160px]" smDown={{ display: 'none' }}>{label}</styled.span>
          <styled.span display="inline-flex" color="text.dimmed" smDown={{ display: 'none' }}>
            <IconChevronDown size={13} stroke={1.5} />
          </styled.span>
        </TextButton>
      </MenuTarget>
      <MenuDropdown aria-label="Diffs">
        <MenuLabel className={menuLabelClass}>Compare the model with</MenuLabel>
        {diffs.map(diff => (
          <MenuRadioItem
            key={diff.id}
            checked={diff.id === diffId}
            label={diff.title ?? diff.id}
            hint={viewsChanged(diff)}
            onClick={() => selectDiff(diff.id)}
          />
        ))}
        {active && (
          <>
            <MenuDivider />
            <MenuLabel className={menuLabelClass}>Show</MenuLabel>
            {compareModes.map(m => (
              <MenuRadioItem
                key={m.value}
                checked={m.value === mode}
                label={m.label}
                hint={m.hint}
                closeMenuOnClick={false}
                onClick={() => selectCompareMode(m.value)}
              />
            ))}
            <MenuDivider />
            <MenuItem className={menuRowClass} onClick={() => selectDiff(null)}>
              Stop comparing
            </MenuItem>
          </>
        )}
      </MenuDropdown>
    </Menu>
  )
}
