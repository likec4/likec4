import { viewTitle } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled, UnstyledButton } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { IconBox, IconChevronDown, IconFileText, IconX } from '@tabler/icons-react'
import { TabGroup } from './TabGroup'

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
 * (a dormant tab: the view as it was saved, it may be gone since), or with what is over it: the element its inspector is expanded on,
 * or its open doc.
 * The close button takes the place of the view icon while the tab is hovered (or the button is focused).
 */
export function TabButton(
  { title, view, element, doc, selected, browserOpen, closable, onActivate, onClose }: TabButtonProps & {
    title: string
    view: { id: string; _type: 'element' | 'deployment' | 'dynamic' }
    /** The inspector of the tab is expanded on an element, over the view */
    element?: { title: string } | null | undefined
    /** The doc of the tab, over the view and under the expanded inspector */
    doc?: { title: string } | null | undefined
  },
) {
  const label = element?.title ?? doc?.title ?? viewTitle(title)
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
        {element
          ? <IconBox size={15} stroke={1.5} className={tabIconClass} />
          : doc
          ? <IconFileText size={15} stroke={1.5} className={tabIconClass} />
          : <ViewIcon view={view} colored size={15} className={tabIconClass} />}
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
