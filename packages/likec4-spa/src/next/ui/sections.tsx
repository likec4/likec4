import type { ReactNode } from 'react'
import { styled } from '@likec4/styles/jsx'
import { isTruthy } from 'remeda'

/**
 * The facts of what an inspector or a preview shows, as labels and values in two columns: put {@link Fact} in it
 */
export const FactList = styled('dl', {
  base: {
    margin: '0',
    display: 'grid',
    gridTemplateColumns: '[minmax(64px, max-content) minmax(0, 1fr)]',
    columnGap: '3',
    rowGap: '1.5',
    alignItems: 'baseline',
    '& dd': { margin: '0', minWidth: '0' },
  },
})

const FactLabel = styled('dt', {
  base: {
    textStyle: 'caption',
    color: 'text.dimmed',
  },
  variants: {
    stacked: {
      true: { gridColumn: '1 / -1' },
    },
  },
})

const FactValue = styled('dd', {
  variants: {
    stacked: {
      // close to its label: the gap of the rows is between facts
      true: { gridColumn: '1 / -1', marginTop: '-0.5' },
    },
  },
})

/** A value that is only text: a technology, a kind */
export const FactText = styled('span', {
  base: {
    textStyle: 'control',
    fontSize: 'md',
    fontWeight: 'medium',
    overflowWrap: 'anywhere',
  },
})

/**
 * A fact in a {@link FactList}: its label, in small letters (`technology`, `deployed to`), and its value.
 * With no value it says `empty`: leave the fact out to say nothing.
 *
 * @param stacked the value under the label, as wide as the list (a description, a path that needs the room)
 */
export function Fact({ label, stacked = false, children }: {
  label: string
  stacked?: boolean
  children?: ReactNode
}) {
  return (
    <>
      <FactLabel stacked={stacked}>{label}</FactLabel>
      <FactValue stacked={stacked}>
        {isTruthy(children)
          ? children
          // quieter than a label: a list of facts reads by its values, and this is none
          : <styled.span fontSize="sm" color="text.subtle">empty</styled.span>}
      </FactValue>
    </>
  )
}

export const Section = styled('section', {
  base: {
    marginBottom: '4',
  },
})

export const SectionTitle = styled('h2', {
  base: {
    // no browser margin above: inside a padded box (a stat) it would not collapse
    marginTop: '0',
    textStyle: 'caption',
    color: 'text.dimmed',
    marginBottom: '1',
  },
})
