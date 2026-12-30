import { css } from '@likec4/styles/css'
import { UnstyledButton } from '@likec4/styles/jsx'
import { IconHome } from '@tabler/icons-react'
import { TabGroup } from './TabGroup'

const noShrinkClass = css({ flex: 'none' })

/**
 * The workspace tab: the workspace overview. Selected on the overview, where it is labeled;
 * an icon in the top bar of the shell, before the tabs: there a plain button (`inTabList={false}`).
 */
export function WorkspaceTab({ selected, inTabList = true, onActivate }: {
  selected: boolean
  /**
   * Whether it stands in a `tablist`: a tab then, else a button
   * @default true
   */
  inTabList?: boolean
  onActivate?: () => void
}) {
  return (
    <TabGroup {...selected && { 'data-selected': '' }} flex="none" minWidth="control.xs">
      <UnstyledButton
        type="button"
        {...inTabList && { role: 'tab', 'aria-selected': selected }}
        {...!selected && { 'aria-label': 'Workspace', title: 'Workspace' }}
        onClick={onActivate}
        textStyle="control"
        fontWeight={selected ? 'medium' : 'normal'}
        color="inherit"
        display="flex"
        alignItems="center"
        justifyContent="center"
        gap="1.5"
        flex="1"
        minWidth="0"
        height="full"
        paddingInline={selected ? '2' : '0'}
      >
        <IconHome size={15} stroke={1.5} className={noShrinkClass} />
        {selected && <span>Workspace</span>}
      </UnstyledButton>
    </TabGroup>
  )
}
