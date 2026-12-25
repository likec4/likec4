import { viewTitle } from '@likec4/core/model'
import { selectDiagramContext, useDiagramCompareLayout, useDiagramSelector, ViewIcon } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { Menu, MenuDivider, MenuDropdown, MenuItem, MenuLabel, MenuTarget } from '@mantine/core'
import { IconChevronDown, IconPlayerStopFilled } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { menuLabelClass, menuRowClass } from '../../components/view-page/menu-styles'
import { selectTabSnapshot, useTabSelector } from './ctx'
import { LayoutSwitch } from './LayoutSwitch'
import { selectLeftDockOpen } from './tab.machine'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

const selectView = selectDiagramContext(s => ({
  id: s.view.id,
  _type: s.view._type,
  title: viewTitle(s.view),
}), deepEqual)

// the left dock has the switch over the drifts it lists
const selectDockOpen = selectTabSnapshot(selectLeftDockOpen)

/**
 * The top bar while the diagram compares its manual layout with the latest auto layout, in place of the tabs:
 * the view, what to do with the manual layout (with an editor), and Stop.
 * The drifts and the switch of the layout shown are in the left dock; the switch is here while the dock is closed.
 * As the walkthrough bar, a panel over the diagram.
 */
export function CompareBar() {
  const [compare, ops] = useDiagramCompareLayout()
  const view = useDiagramSelector(selectView)
  const dockOpen = useTabSelector(selectDockOpen)
  if (!compare.isEnabled) {
    return null
  }
  const { layout } = compare

  return (
    <styled.div
      role="toolbar"
      aria-label="Compare layouts"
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
        {view.title}
      </styled.span>
      <styled.span aria-hidden flex="none" width="[1px]" height="[16px]" marginInline="1" bg="border.subtle" />
      {!dockOpen && <LayoutSwitch />}
      {compare.hasEditor && (
        <Menu position="bottom-end" width={260}>
          <MenuTarget>
            <RecipeButton
              type="button"
              size="sm"
              display="inline-flex"
              alignItems="center"
              gap="1"
              marginInlineStart="1"
            >
              Manual layout
              <IconChevronDown size={13} stroke={1.5} />
            </RecipeButton>
          </MenuTarget>
          <MenuDropdown>
            <MenuItem
              className={menuRowClass}
              disabled={!compare.canApplyLatest || layout === 'auto'}
              onClick={() => ops.applyLatestToManual()}
            >
              <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
                <styled.span fontWeight="medium">Update with model changes</styled.span>
                <styled.span textStyle="caption" color="text.dimmed">
                  {!compare.canApplyLatest
                    ? 'The view type changed: delete this layout instead'
                    : layout === 'auto'
                    ? 'Switch to “Manual” first'
                    : 'Adds new items, removes deleted ones, keeps your positions'}
                </styled.span>
              </styled.span>
            </MenuItem>
            <MenuItem className={menuRowClass} onClick={() => ops.resetManualLayout()}>
              <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
                <styled.span fontWeight="medium">Delete manual layout</styled.span>
                <styled.span textStyle="caption" color="text.dimmed">
                  The view goes back to the auto layout
                </styled.span>
              </styled.span>
            </MenuItem>
            <MenuDivider />
            <MenuLabel className={menuLabelClass}>
              {/* neither is in the undo history of the editor */}
              You can’t undo these actions. Commit <code>{compare.viewId}.likec4.snap</code> first.
            </MenuLabel>
          </MenuDropdown>
        </Menu>
      )}
      <RecipeButton
        type="button"
        size="sm"
        display="inline-flex"
        alignItems="center"
        gap="1.5"
        marginInlineStart="1"
        onClick={() => ops.toggleCompare('off')}
      >
        <IconPlayerStopFilled size={11} />
        Stop
      </RecipeButton>
    </styled.div>
  )
}
