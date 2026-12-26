import type { LikeC4Model } from '@likec4/core/model'
import type { ReactNode } from 'react'
import { css } from '@likec4/styles/css'
import { type HTMLStyledProps, styled } from '@likec4/styles/jsx'
import { IconArrowRight } from '@tabler/icons-react'
import { RowCaption, RowText } from '../ui'
import { type ElementLook, ShapeMark } from './ShapeMark'

/**
 * An element by its shape and name, in a row or a title: the one place for the space between them.
 * The shape is on the first line of the text, whatever the text style around is.
 */
export function ElementLabel({ dimmed, children, look, ...props }: HTMLStyledProps<'span'> & {
  look: ElementLook
  /** The shape is faded, for a row whose text is */
  dimmed?: boolean
  children: ReactNode
}) {
  return (
    // the silhouettes have air of their own, so the gap is less than between other parts of a row
    <styled.span display="flex" alignItems="flex-start" gap="1" minWidth="0" {...props}>
      <styled.span
        display="inline-flex"
        flex="none"
        alignItems="center"
        height="[1lh]"
        {...dimmed && { opacity: '0.5' }}>
        <ShapeMark {...look} />
      </styled.span>
      {children}
    </styled.span>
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

/**
 * Content of a row of a relationship of `element`: the element on the other side.
 * A relationship of a nested element names it, the title and technology of the relationship follow.
 */
export function RelationshipRowLabel({ element, relation, direction, look }: {
  element: LikeC4Model.Element
  relation: LikeC4Model.Relationship
  direction: 'incoming' | 'outgoing'
  look: (element: LikeC4Model.Element) => ElementLook
}) {
  const incoming = direction === 'incoming'
  const [other, own] = incoming ? [relation.source, relation.target] : [relation.target, relation.source]
  const caption = [
    own.id !== element.id && (incoming ? `to ${own.title}` : `from ${own.title}`),
    relation.title,
    relation.technology,
  ].filter(Boolean).join(' · ')
  return (
    <>
      {/* outgoing: the arrow leads to the element; the direction is in the group title for assistive technology */}
      {!incoming && <IconArrowRight size={14} stroke={2} aria-hidden="true" className={rowArrowClass} />}
      <ElementRowLabel
        wrap
        look={look(other)}
        name={
          <>
            {other.title}
            {incoming && <IconArrowRight size={14} stroke={2} aria-hidden="true" className={inlineArrowClass} />}
          </>
        }
        caption={caption} />
    </>
  )
}

const rowArrowClass = css({ flex: 'none', marginTop: '[3px]', marginInlineEnd: '-1' })
const inlineArrowClass = css({ display: 'inline', verticalAlign: '[-2px]', marginInlineStart: '1' })

type End = { title: string; look: ElementLook }

/**
 * Content of the title of a relationship: its source and target, always on one line.
 * A name that does not fit is cut, the full one is in its tooltip. The names share the width equally,
 * and what a short one leaves goes to the other.
 */
export function RelationshipEnds({ source, target }: { source: End; target: End }) {
  return (
    <styled.span
      display="grid"
      gridTemplateColumns="[minmax(0, max-content) auto minmax(0, max-content)]"
      justifyContent="start"
      alignItems="center"
      columnGap="1"
    >
      <ElementLabel look={source.look}>
        <styled.span truncate title={source.title}>{source.title}</styled.span>
      </ElementLabel>
      <styled.span color="text.dimmed" display="inline-flex" aria-label="to">
        <IconArrowRight size={14} stroke={1.5} aria-hidden="true" />
      </styled.span>
      <ElementLabel look={target.look}>
        <styled.span truncate title={target.title}>{target.title}</styled.span>
      </ElementLabel>
    </styled.span>
  )
}
