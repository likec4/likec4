import type { ViewId } from '@likec4/core/types'
import { useDiagramCompareLayout } from '@likec4/diagram'
import { styled, VStack } from '@likec4/styles/jsx'
import { Menu, MenuDivider, MenuDropdown, MenuItem, MenuLabel, MenuTarget } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { menuLabelClass, menuRowClass } from '../../components/view-page/menu-styles'
import { RecipeButton } from '../ui/buttons'
import { FactText } from '../ui/sections'

/**
 * That the view is laid out by hand: has a snapshot. While the diagram is edited, a menu that deletes it,
 * the only way while the layout is in sync (out of sync, comparing offers it too).
 * What is out of sync is in the warning under the facts.
 */
export function ManualLayout({ viewId, editable }: { viewId: ViewId; editable: boolean }) {
  const [compare, ops] = useDiagramCompareLayout()
  // the diagram acts on the view it shows
  if (!editable || compare.viewId !== viewId) {
    return <FactText>manual</FactText>
  }
  return (
    <Menu position="bottom-start" width={260}>
      <MenuTarget>
        <RecipeButton variant="outline" size="sm" gap="1">
          manual
          <IconChevronDown size={13} stroke={1.5} aria-hidden="true" />
        </RecipeButton>
      </MenuTarget>
      <MenuDropdown aria-label="Manual layout">
        <MenuItem className={menuRowClass} onClick={() => ops.resetManualLayout()}>
          <VStack as="span" gap="0.5" minWidth="0">
            <styled.span fontWeight="medium">Delete manual layout</styled.span>
            <styled.span textStyle="caption" color="text.dimmed">The view goes back to the auto layout</styled.span>
          </VStack>
        </MenuItem>
        <MenuDivider />
        <MenuLabel className={menuLabelClass}>
          {/* it is not in the undo history of the editor */}
          You can’t undo this action. Commit <code>{viewId}.likec4.snap</code> first.
        </MenuLabel>
      </MenuDropdown>
    </Menu>
  )
}
