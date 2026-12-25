import { viewTitle } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled, UnstyledButton } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { IconChevronDown, IconHome, IconX } from '@tabler/icons-react'

/*
 * Tabs of the top bar: the tabs of the shell, and the workspace tab (the workspace overview).
 * The workspace overview shows the tabs of the shell too, as they were saved, without the shell.
 */

export type TabButtonProps = {
  selected: boolean
  /** The views browser of the active tab is open */
  browserOpen?: boolean
  closable: boolean
  onActivate: () => void
  onClose?: (() => void) | undefined
}

/**
 * A tab and its close button, titled with the view of the tab without its folders
 * (a dormant tab: the view as it was saved, it may be gone since).
 * The close button takes the place of the view icon while the tab is hovered (or the button is focused).
 */
export function TabButton({ title, view, selected, browserOpen, closable, onActivate, onClose }: TabButtonProps & {
  title: string
  view: { id: string; _type: 'element' | 'deployment' | 'dynamic' }
}) {
  const label = viewTitle(title)
  return (
    <TabGroup data-selected={selected || undefined} data-closable={closable || undefined}>
      <UnstyledButton
        type="button"
        role="tab"
        aria-selected={selected}
        {...selected && browserOpen !== undefined && { 'aria-haspopup': 'dialog', 'aria-expanded': browserOpen }}
        title={selected && browserOpen !== undefined ? `${title}: other views` : title}
        onClick={onActivate}
        textStyle="control"
        fontWeight={selected ? 'medium' : 'normal'}
        color="inherit"
        display="flex"
        alignItems="center"
        gap="1.5"
        flex="1"
        minWidth="0"
        height="full"
        paddingInlineStart="2"
        paddingInlineEnd="2"
        css={{ '& > span': { truncate: true } }}
      >
        <ViewIcon view={view} colored size={15} className={tabIconClass} />
        <span>{label}</span>
        {selected && browserOpen !== undefined && <IconChevronDown size={13} stroke={1.5} className={noShrinkClass} />}
      </UnstyledButton>
      {closable && (
        <TabClose type="button" data-tab-close aria-label={`Close ${label}`} onClick={onClose}>
          <IconX size={12} stroke={2} />
        </TabClose>
      )}
    </TabGroup>
  )
}

const noShrinkClass = css({ flex: 'none' })

/** The icon of an inactive tab is dimmed; hidden under the close button */
const tabIconClass = css({
  flex: 'none',
  // a lighter dim in light: at 0.55 the purple washes out to lavender on the light canvas
  opacity: { base: '0.75', _dark: '0.55' },
  '[data-selected] &': { opacity: '1' },
  '[data-closable]:is(:hover, :has(:focus-visible)) &': { opacity: '0' },
})

/** A tab: the tab button and its close button on one fill */
export const TabGroup = styled('div', {
  base: {
    layerStyle: 'button.default',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flex: '[0 1 auto]',
    // a crowded bar shrinks the inactive tabs to the icon and two letters of the title, then it scrolls (`TabScroller`)
    minWidth: '[68px]',
    maxWidth: '[180px]',
    height: '[28px]',
    borderRadius: 'sm',
    // the active tab: the fill of the layer style and a hairline
    '&[data-selected]': { flex: 'none', boxShadow: '[inset 0 0 0 1px var(--colors-border-subtle)]' },
    // the close button shows over the view icon
    '&:hover > [data-tab-close], & > [data-tab-close]:focus-visible': { opacity: '1', pointerEvents: 'auto' },
  },
})

/** Close button of a tab, over the view icon: shown while the tab is hovered or the button is focused */
const TabClose = styled('button', {
  base: unstyledButton.raw({
    position: 'absolute',
    top: '[4px]',
    left: '[5px]',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '[20px]',
    height: '[20px]',
    borderRadius: 'sm',
    color: 'text',
    opacity: '0',
    pointerEvents: 'none',
    // the light tint is lost on the hovered tab in light: a solid fill there
    _hover: {
      backgroundColor: { base: 'status.danger.light', _light: 'status.danger.filled' },
      color: { base: 'status.danger.light.text', _light: 'status.danger.filled.text' },
    },
    _active: {
      transform: 'translateY(1px)',
    },
  }),
})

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
