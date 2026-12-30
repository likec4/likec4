import { styled } from '@likec4/styles/jsx'
import { Fragment } from 'react'
import { InlineButton } from '../ui/buttons'

/**
 * The parents on one line. Where they do not fit, the long names are cut first, down to a few letters:
 * a short one cut by a letter says nothing (`EU` as `E…`). The short ones give only when no long one can
 * (as the steps of `DeployedTo`)
 */
const Path = styled('nav', {
  base: {
    textStyle: 'caption',
    display: 'flex',
    alignItems: 'baseline',
    gap: '1',
    // the head below starts over the padding of the body (see `StickyHead`): its surface would cover this line.
    // No margin below: the expanded head has its padding on top
    position: 'relative',
    zIndex: '[2]',
    // clear of the button in the corner of the page, as the title below
    paddingInlineEnd: '[var(--inspector-actions, 0px)]',
    '& > [data-long]': {
      // so much more than the others that they lose nothing
      flexShrink: '[1000000]',
      minWidth: '[3ch]',
    },
  },
})

/** A name longer than this is cut before the shorter ones (CSS does not see the length of a text) */
const LONG_NAME = 8

/** The name of a parent, cut where the line has no room (the `title` of its button has it whole) */
const Name = styled('span', {
  base: {
    display: 'block',
    truncate: true,
  },
})

const Slash = styled('span', {
  base: {
    flex: 'none',
  },
})

/**
 * Where the expanded inspector is: the parents of what it shows, by their titles, from the outermost to the one
 * that holds it. Each is a button, and a slash follows each: the line reads on into the title below it.
 * Nothing without parents
 */
export function Parents<P extends { id: string; title: string }>({ parents, onShow }: {
  /** From the outermost */
  parents: ReadonlyArray<P>
  /** A parent is clicked */
  onShow: (parent: P) => void
}) {
  if (parents.length === 0) {
    return null
  }
  return (
    <Path aria-label="Parents">
      {parents.map(parent => (
        <Fragment key={parent.id}>
          <InlineButton
            type="button"
            title={parent.title}
            onClick={() => onShow(parent)}
            dimmed
            {...parent.title.length > LONG_NAME && { 'data-long': '' }}
          >
            <Name>{parent.title}</Name>
          </InlineButton>
          <Slash aria-hidden="true">/</Slash>
        </Fragment>
      ))}
    </Path>
  )
}
