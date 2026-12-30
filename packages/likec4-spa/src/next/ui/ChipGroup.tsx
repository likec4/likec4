import type { MouseEvent, ReactNode } from 'react'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { Popover, PopoverDropdown, PopoverTarget, ScrollArea } from '@mantine/core'
import { IconCheck, IconChevronDown, IconChevronRight, IconX } from '@tabler/icons-react'
import { useEscape } from '../state/useEscape'
import { IconButton } from './buttons'

/** A value to pick, as a chip of a {@link ChipGroup} */
export interface GroupChip {
  readonly key: string
  /** What the chip says */
  readonly label: ReactNode
  /** How many things have the value */
  readonly count?: number | undefined
  /** It is picked */
  readonly pressed: boolean
}

const preventFocus = (e: MouseEvent) => e.preventDefault()

/**
 * A group of values to pick, in a row with other groups ({@link ChipGroupBar}): its label, then its chips.
 * A chip picks its value, and drops it again: a picked one has a cross in place of its count.
 * - The picked ones are pinned after the label: they do not scroll with the row, and stay while the group is collapsed.
 * - The row has as many of the others as the caller gives, and scrolls where they do not fit, fading at its end.
 * - A button opens the list of all the values, the picked ones checked.
 * - With something picked, a button drops all of the group.
 * - The label collapses the group, to leave the room to the others.
 *
 * It keeps no state: the caller says what is picked, collapsed, and whether the list is open.
 *
 * @param plural what the values are, in a sentence: "All tags", "Clear kinds"
 * @param keepFocus its buttons take no focus, by a click or by Tab: for where the focus has to stay
 * in a field (a search), which then has to give the keys another way to the same values
 */
export function ChipGroup(
  {
    label,
    plural,
    pinned,
    shown,
    all,
    collapsed,
    listOpen,
    keepFocus = false,
    onCollapse,
    onListToggle,
    onListClose,
    onToggle,
    onClear,
  }: {
    label: string
    plural: string
    /** The picked chips */
    pinned: ReadonlyArray<GroupChip>
    /** The chips of the row: not the picked ones */
    shown: ReadonlyArray<GroupChip>
    /** Every chip, for the list */
    all: ReadonlyArray<GroupChip>
    collapsed: boolean
    listOpen: boolean
    keepFocus?: boolean
    onCollapse: () => void
    onListToggle: () => void
    onListClose: () => void
    onToggle: (key: string) => void
    onClear: () => void
  },
) {
  // the list has no focus then, and does not see the key: the stack closes it, before what the group is in
  useEscape(listOpen && keepFocus, onListClose)

  // as one set of props: what a button of the group needs to leave the focus where it is
  const noFocus = keepFocus ? { tabIndex: -1, onMouseDown: preventFocus } : {}
  const chip = (item: GroupChip) => (
    <Chip key={item.key} type="button" aria-pressed={item.pressed} {...noFocus} onClick={() => onToggle(item.key)}>
      <span>{item.label}</span>
      {item.pressed
        ? (
          <ChipCross>
            <IconX size={12} stroke={2} aria-hidden="true" />
          </ChipCross>
        )
        : item.count !== undefined && <ChipCount>{item.count}</ChipCount>}
    </Chip>
  )
  return (
    <GroupBox role="group" aria-label={label} collapsed={collapsed}>
      <GroupLabel type="button" aria-expanded={!collapsed} {...noFocus} onClick={onCollapse}>
        <Chevron data-open={collapsed ? undefined : true}>
          <IconChevronRight size={12} stroke={1.75} aria-hidden="true" />
        </Chevron>
        {label}
      </GroupLabel>
      {pinned.length > 0 && <Pinned>{pinned.map(chip)}</Pinned>}
      {!collapsed && (
        <>
          <Chips>{shown.map(chip)}</Chips>
          <Popover
            opened={listOpen}
            onChange={opened => !opened && onListClose()}
            position="bottom-end"
            offset={6}
            width={240}
            // in a modal dialog (the top layer) what is outside of it is behind it
            withinPortal={false}
            trapFocus={!keepFocus}
            returnFocus={!keepFocus}
            closeOnEscape={!keepFocus}
          >
            <PopoverTarget>
              <IconButton
                width="control.xxs"
                height="control.xxs"
                aria-label={`All ${plural}`}
                title={`All ${plural}`}
                {...noFocus}
                onClick={onListToggle}
              >
                <IconChevronDown size={14} stroke={1.75} aria-hidden="true" />
              </IconButton>
            </PopoverTarget>
            <PopoverDropdown aria-label={`All ${plural}`} className={listClass}>
              <ScrollArea.Autosize mah={280} type="hover" overscrollBehavior="contain">
                {all.map(item => (
                  <ListRow
                    key={item.key}
                    type="button"
                    aria-pressed={item.pressed}
                    {...noFocus}
                    onClick={() => onToggle(item.key)}
                  >
                    <Check>
                      {item.pressed && <IconCheck size={14} stroke={2.5} aria-hidden="true" />}
                    </Check>
                    <styled.span flex="1" minWidth="0" truncate>{item.label}</styled.span>
                    {item.count !== undefined && <ChipCount>{item.count}</ChipCount>}
                  </ListRow>
                ))}
              </ScrollArea.Autosize>
            </PopoverDropdown>
          </Popover>
        </>
      )}
      {pinned.length > 0 && (
        <IconButton
          width="control.xxs"
          height="control.xxs"
          aria-label={`Clear ${plural}`}
          title={`Clear ${plural}`}
          {...noFocus}
          onClick={onClear}
        >
          <IconX size={12} stroke={2} aria-hidden="true" />
        </IconButton>
      )}
    </GroupBox>
  )
}

/** The row of the groups ({@link ChipGroup}): they share it, and wrap where the window is narrow */
export const ChipGroupBar = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.5',
    flex: 'none',
    paddingBlock: '1.5',
    paddingInline: '2.5',
    borderBottom: 'subtle',
    smDown: { flexWrap: 'wrap' },
  },
})

/**
 * The groups share the row; a collapsed one takes only its label.
 * Narrow: there is no room for the chips, a group is its label and the button of its list
 */
const GroupBox = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5',
    flex: '[1 1 0]',
    minWidth: '0',
    padding: '0.5',
    borderRadius: 'md',
    backgroundColor: 'surface.sunken',
    boxShadow: '[inset 0 0 0 1px {colors.border.subtle}]',
    smDown: { flex: 'none' },
  },
  variants: {
    collapsed: {
      true: { flex: 'none' },
    },
  },
})

const GroupLabel = styled('button', {
  base: unstyledButton.raw({
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    height: 'control.xxs',
    paddingInlineStart: '1',
    paddingInlineEnd: '1.5',
    borderRadius: 'sm',
    textStyle: 'caption',
    fontWeight: 'medium',
    cursor: 'pointer',
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

/** Points down while the group is open */
const Chevron = styled('span', {
  base: {
    display: 'inline-flex',
    transition: 'fast',
    '&:is([data-open])': { transform: 'rotate(90deg)' },
  },
})

/**
 * The picked filters of a group, before its row: they do not scroll with it. As many as fit:
 * with more of them than the group has room for, they scroll among themselves
 */
const Pinned = styled('div', {
  base: {
    display: 'flex',
    gap: '1',
    flex: '[0 1 auto]',
    minWidth: '0',
    // the room of the shadow of a chip: what scrolls clips it
    paddingBlock: '0.5',
    overflowX: 'auto',
    overscrollBehaviorX: 'contain',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
  },
})

/** The chips go past the end of the row, fading: it scrolls, and the list has all of them */
const Chips = styled('div', {
  base: {
    display: 'flex',
    gap: '1',
    flex: '1',
    minWidth: '0',
    // the room of the shadow of a chip: what scrolls clips it
    paddingBlock: '0.5',
    overflowX: 'auto',
    overscrollBehaviorX: 'contain',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
    paddingInlineEnd: '4',
    maskImage: '[linear-gradient(to right, black calc(100% - 24px), transparent)]',
    smDown: { display: 'none' },
  },
})

/** Raised above its group, which is sunken. Pressed, it is a picked filter: on the fill of what is selected */
const Chip = styled('button', {
  base: unstyledButton.raw({
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[20px]',
    paddingInline: '2',
    borderRadius: 'lg',
    textStyle: 'caption',
    fontWeight: 'medium',
    color: 'control.text',
    whiteSpace: 'nowrap',
    backgroundColor: 'surface.popover',
    boxShadow: '[inset 0 0 0 1px {colors.border.subtle}, {shadows.xs}]',
    cursor: 'pointer',
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _activated: {
      backgroundColor: 'surface.selected',
      color: 'text',
      _hover: { backgroundColor: 'surface.selected', color: 'text' },
    },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
})

const ChipCount = styled('span', {
  base: {
    flex: 'none',
    textStyle: 'count',
  },
})

/** The whole chip drops its value, the cross only says so */
const ChipCross = styled('span', {
  base: {
    flex: 'none',
    display: 'inline-flex',
    // the room of the cross, as of a digit
    marginInlineEnd: '[-3px]',
    color: 'text.dimmed',
    'button:hover > &': { color: 'text' },
  },
})

const listClass = css({
  padding: '1',
})

/** A filter in the list of its group: checked when picked, with no fill (many may be) */
const ListRow = styled('button', {
  base: unstyledButton.raw({
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    width: 'full',
    minHeight: 'control.xs',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    fontWeight: 'medium',
    textAlign: 'start',
    cursor: 'pointer',
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[-2px]' },
  }),
})

const Check = styled('span', {
  base: {
    flex: 'none',
    display: 'inline-flex',
    width: '[14px]',
    color: 'text.link',
  },
})
