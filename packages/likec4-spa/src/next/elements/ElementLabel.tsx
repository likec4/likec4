import type { ReactNode } from 'react'
import type { ElementLook } from './element-look'
import { type HstackProps, HStack, styled } from '@likec4/styles/jsx'
import { RowCaption, RowText } from '../ui/rows'
import { ShapeMark } from './ShapeMark'

/**
 * An element by its shape and name, in a row or a title: the one place for the space between them.
 * The shape is on the first line of the text, whatever the text style around is.
 */
export function ElementLabel({ dimmed, children, look, ...props }: HstackProps & {
  look: ElementLook
  /** The shape is faded, for a row whose text is */
  dimmed?: boolean
  children: ReactNode
}) {
  return (
    // the silhouettes have air of their own, so the gap is less than between other parts of a row
    <HStack
      as="span"
      alignItems="flex-start"
      gap="1"
      minWidth="0"
      // the baseline of the label is of its text, not of the shape: beside another text (the label of a fact)
      // they are on one line
      css={{ '& > :last-child': { alignSelf: 'baseline' } }}
      {...props}
    >
      <styled.span
        display="inline-flex"
        flex="none"
        alignItems="center"
        height="[1lh]"
        {...dimmed && { opacity: '0.5' }}>
        <ShapeMark {...look} />
      </styled.span>
      {children}
    </HStack>
  )
}

/** Content of a row of an element: its name, and a caption under it */
export function ElementRowLabel({ look, name, caption, wrap }: {
  look: ElementLook
  name: ReactNode
  caption: string
  /** The caption wraps instead of being cut */
  wrap?: boolean
}) {
  return (
    <ElementLabel look={look}>
      <RowText wrap={wrap} flex="1">
        <styled.span fontWeight="medium">{name}</styled.span>
        {caption && <RowCaption>{caption}</RowCaption>}
      </RowText>
    </ElementLabel>
  )
}
