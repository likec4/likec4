import { extractViewTitleFromPath } from '@likec4/core/model'
import { selectDiagramContext, useDiagramCompareLayout, useDiagramSelector, ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { token } from '@likec4/styles/tokens'
import { Menu, MenuDropdown, MenuItem, MenuLabel, MenuTarget, SegmentedControl } from '@mantine/core'
import { IconChevronDown, IconPlayerStopFilled } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { menuRowClass } from '../../components/view-page/menu-styles'

/** A button of the `button` recipe */
const RecipeButton = styled('button', button)

const layouts = [
  { value: 'manual', label: 'Saved manual' },
  { value: 'auto', label: 'Latest auto' },
] as const

const isLayout = (value: string): value is 'manual' | 'auto' => value === 'manual' || value === 'auto'

const selectView = selectDiagramContext(s => ({
  id: s.view.id,
  _type: s.view._type,
  title: extractViewTitleFromPath(s.view.title ?? s.view.id),
}), deepEqual)

// the layout shown in its compare color, the text on it as on the matching status fill
const switcherLabelClass = {
  manual: css({ '&:is([data-active])': { fontWeight: 'medium', color: 'status.warning.filled.text' } }),
  auto: css({ '&:is([data-active])': { fontWeight: 'medium', color: 'status.success.filled.text' } }),
} as const

/**
 * The top bar while the diagram compares its manual layout with the latest auto layout, in place of the tabs:
 * the view, which layout it shows, what to do with the manual one (with an editor), and Stop
 * (the drifts themselves are in the left dock). As the walkthrough bar, a panel over the diagram.
 */
export function CompareBar() {
  const [compare, ops] = useDiagramCompareLayout()
  const view = useDiagramSelector(selectView)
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
      <SegmentedControl
        size="xs"
        withItemsBorders={false}
        aria-label="Layout shown"
        color={token.var(layout === 'manual' ? 'colors.likec4.compare.manual' : 'colors.likec4.compare.latest')}
        classNames={{ label: switcherLabelClass[layout] }}
        value={layout}
        onChange={value => {
          if (isLayout(value)) {
            ops.switchLayout(value)
          }
        }}
        data={layouts}
      />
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
            <MenuLabel>
              Changes <code>{compare.viewId}.likec4.snap</code>: keep it under version control
            </MenuLabel>
            <MenuItem
              className={menuRowClass}
              disabled={!compare.canApplyLatest || layout === 'auto'}
              onClick={() => ops.applyLatestToManual()}
            >
              <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
                <styled.span fontWeight="medium">Sync with latest</styled.span>
                <styled.span textStyle="caption" color="text.dimmed">
                  {!compare.canApplyLatest
                    ? 'Not possible: the view type changed'
                    : layout === 'auto'
                    ? 'Show the saved manual layout first'
                    : 'Move what changed, keep the rest where it is'}
                </styled.span>
              </styled.span>
            </MenuItem>
            <MenuItem className={menuRowClass} onClick={() => ops.resetManualLayout()}>
              <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
                <styled.span fontWeight="medium">Reset manual</styled.span>
                <styled.span textStyle="caption" color="text.dimmed">Back to the auto layout</styled.span>
              </styled.span>
            </MenuItem>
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
