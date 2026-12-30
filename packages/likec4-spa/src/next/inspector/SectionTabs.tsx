import { HStack, styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { useRef } from 'react'
import { useSectionScroll } from './useSectionScroll'

export type InspectorSection = {
  /** As the `id` of its `TitledSection`; the first section is the start of the page and needs none */
  id: string
  label: string
  count?: number
}

/**
 * The sections of the expanded inspector, in its head: a click scrolls the page to the section, and the section
 * that is read is the current one. They are places on one page and not panels, so it is a navigation, not a tablist.
 *
 * @param sections in the order of the page
 */
export function SectionTabs({ sections }: { sections: ReadonlyArray<InspectorSection> }) {
  const ref = useRef<HTMLDivElement>(null)
  const { current, scrollTo } = useSectionScroll(ref, sections.map(s => s.id))

  return (
    // the labels start on the line of the title above, not the buttons around them
    <HStack ref={ref} as="nav" aria-label="Sections" gap="0.5" flexWrap="wrap" marginTop="3" marginInline="-2.5">
      {sections.map(({ id, label, count }) => (
        <SectionTab key={id} aria-current={id === current ? 'location' : undefined} onClick={() => scrollTo(id)}>
          {label}
          {count !== undefined && <styled.span textStyle="count">{count}</styled.span>}
        </SectionTab>
      ))}
    </HStack>
  )
}

/**
 * The current one is told by its text alone, with no fill: it changes while the page scrolls,
 * and a fill there reads as a hover. The fill is only under the pointer
 */
const SectionTab = styled('button', {
  base: unstyledButton.raw({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: 'control.xs',
    paddingInline: '2.5',
    borderRadius: 'sm',
    textStyle: 'control',
    fontWeight: 'medium',
    color: 'text.dimmed',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    _activated: { color: 'text.bright' },
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[1px]' },
  }),
}, {
  defaultProps: {
    type: 'button',
  },
})
