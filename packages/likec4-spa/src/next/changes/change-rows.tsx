import type { ChangedNode } from '../../context/drift-tree'
import { useLikeC4Styles } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { IconArrowNarrowRight } from '@tabler/icons-react'
import { ElementLabel } from '../elements/ElementLabel'

/*
 * The rows of what changed in a view, in the left dock:
 * the drifts of a layout (`LayoutDrifts`) and the changes of a model diff (`ModelDiffChanges`)
 */

export type ChangeKind = 'added' | 'removed' | 'changed'

/** The title of an element row: its shape on the diagram and its name, faded if the diagram does not have it now */
export function NodeLabel({ node }: { node: Pick<ChangedNode<unknown>, 'title' | 'shape' | 'color' | 'isShown'> }) {
  const styles = useLikeC4Styles()
  return (
    <ElementLabel
      look={{ shape: node.shape, fill: styles.colors(node.color).elements.fill }}
      dimmed={!node.isShown}
    >
      <styled.span truncate>{node.title}</styled.span>
    </ElementLabel>
  )
}

/** The title of a relationship row */
export function EdgeEnds({ source, target }: { source: string; target: string }) {
  return (
    <styled.span display="flex" alignItems="center" gap="1" minWidth="0">
      <styled.span truncate>{source}</styled.span>
      <IconArrowNarrowRight size={14} stroke={1.5} aria-label="to" style={{ flex: 'none' }} />
      <styled.span truncate>{target}</styled.span>
    </styled.span>
  )
}

/** The tags of a row: they wrap under its title */
export const ChangeTags = styled('span', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1',
  },
})

/** A tag of a row: what changed */
export const ChangeTag = styled('span', {
  base: {
    flex: 'none',
    paddingInline: '1.5',
    borderRadius: 'sm',
    borderWidth: 'default',
    borderStyle: 'solid',
    textStyle: 'caption',
    // smaller and medium: the tag must not outshout the title of its row, nor vanish beside it
    fontSize: 'tiny',
    fontWeight: 'medium',
    // the text sits half a pixel above the middle: centered by its line box it reads low.
    // By the padding, as the browser rounds the space that the line height adds
    lineHeight: '[14px]',
    paddingTop: '[0.5px]',
    paddingBottom: '[1.5px]',
  },
  variants: {
    kind: {
      // the fills are too dark (the amber too light) for small text on the dock
      removed: {
        color: 'status.danger.light.text',
        backgroundColor: 'likec4.diff.removed/5',
        borderColor: 'likec4.diff.removed/40',
      },
      added: {
        color: 'status.success.light.text',
        backgroundColor: 'likec4.diff.added/5',
        borderColor: 'likec4.diff.added/40',
      },
      changed: {
        color: 'status.warning.light.text',
        backgroundColor: 'likec4.diff.modified/5',
        borderColor: 'likec4.diff.modified/40',
      },
    },
  },
})

/** The color of a change, where its text says what it is */
export const ChangeDot = styled('span', {
  base: {
    flex: 'none',
    width: '[8px]',
    height: '[8px]',
    borderRadius: '[50%]',
  },
  variants: {
    kind: {
      removed: { backgroundColor: 'likec4.diff.removed' },
      added: { backgroundColor: 'likec4.diff.added' },
      changed: { backgroundColor: 'likec4.diff.modified' },
    },
  },
})
