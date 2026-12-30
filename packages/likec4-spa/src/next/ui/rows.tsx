import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { ComponentProps } from 'react'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { createLink } from '@tanstack/react-router'

/**
 * Rows of a section: they stand out of it by their own padding, so their text is on the edge of the titles
 */
export const RowList = styled('div', {
  base: {
    marginInline: '-2',
  },
})

/**
 * Row of a list: a link to a view.
 * What is clicked is 500, as the buttons (see DESIGN.md): the row says so itself, its captions keep their own weight
 */
const ListRowAnchor = styled('a', {
  base: {
    layerStyle: 'listItem',
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    minHeight: '[30px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    fontWeight: 'medium',
    textDecoration: 'none',
    '& > span:first-child': { truncate: true, flex: '1' },
    // as every control of the shell: the fill of the layer style, and the text goes bright
    _hover: { color: { base: 'control.text.hover', _activated: 'accent.light.text' } },
  },
})

/**
 * `createLink` gets a component with plain `<a>` props, not the Panda styled one:
 * comparing the link options with Panda style props takes TypeScript over ten seconds.
 */
function ListRowA(props: Omit<ComponentProps<'a'>, OmittedHTMLProps>) {
  return <ListRowAnchor {...props} />
}

export const RowLink = createLink(ListRowA)

/**
 * Row of a list that acts in place (another subject of the inspector): a button with the look of {@link RowLink}.
 * The layer style goes to the pattern itself, so its fills are not hidden by the reset.
 */
export function RowButton(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      layerStyle="listItem"
      textStyle="control"
      fontWeight="medium"
      display="flex"
      alignItems="center"
      gap="2"
      width="full"
      minHeight="[30px]"
      paddingInline="2"
      paddingBlock="1"
      borderRadius="sm"
      textAlign="left"
      _hover={{ color: { base: 'control.text.hover', _activated: 'accent.light.text' } }}
      css={{ '& > span:first-child': { truncate: true, flex: '1' } }}
      {...props}
    />
  )
}

/** Two lines of a row: its title over a caption */
export const RowText = styled('span', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: '0',
    '& > *': { truncate: true },
  },
  variants: {
    /**
     * The lines after the first wrap instead of being cut: for captions that are not shown anywhere else
     */
    wrap: {
      true: {
        '& > :not(:first-child)': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
      },
    },
  },
})

export const RowCaption = styled('span', {
  base: {
    textStyle: 'caption',
  },
})

/** Secondary text on the right of a row */
export const RowMeta = styled('span', {
  base: {
    textStyle: 'caption',
    color: 'text.subtle',
    flex: 'none',
  },
})
