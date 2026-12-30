import type { PropsWithChildren, ReactNode } from 'react'
import { HStack, styled, Txt } from '@likec4/styles/jsx'
import { DockBody } from '../ui/dock'

/**
 * The body of an inspector of an element (of the model, or of the deployment model).
 * Expanded, its content is a column in the middle (920px at most), not from edge to edge.
 * A container (`inspector`): what is in it may follow its width, see {@link InspectorOverview}.
 * The padding is the same in a dock and expanded, so that width tells how far the column is from the edges
 * (`RightColumn` keeps the title clear of the button in the corner by it).
 * What it shows is marked as its content (`data-inspector-content`): around it, on the sides and below,
 * the inspector is free, and a double click there expands or collapses it (see `RightColumn`)
 */
export function InspectorBody({ expanded, children }: PropsWithChildren<{ expanded: boolean }>) {
  return (
    <DockBody
      padding="4"
      paddingTop="3"
      containerType="inline-size"
      containerName="inspector"
      {...expanded && { paddingBottom: '16' }}
    >
      <styled.div data-inspector-content {...expanded && { maxWidth: '[920px]', marginInline: 'auto' }}>
        {children}
      </styled.div>
    </DockBody>
  )
}

/**
 * The summary and the description of what the inspector shows.
 *
 * Its sizes follow the title above it, so they go by the mode (`expanded`, as `InspectorHead`), not by the width:
 * a dock made wide keeps its small title, and the text of a page under it would outgrow it.
 * The headings of the text are steps over its size (see `markdownBlock`), each under that title:
 * - in a dock, under the 18px title: 15px text, headings of 17 and 16px, the deeper ones by their weight;
 * - expanded, under the 26px title: 16px text, headings of 22, 20 and 18px.
 */
export const InspectorDescription = styled('div', {
  base: {
    fontSize: '[15px]',
    // a text to read, not a label: more room between its lines than the theme gives (see `markdownBlock`)
    '--md-line-height': '1.55',
    '--md-h1': '1.133',
    '--md-h2': '1.067',
    '--md-h3': '1',
    '--md-h4': '1',
    '--md-h5': '1',
    '--md-h6': '1',
  },
  variants: {
    expanded: {
      true: {
        // the lead size: larger than this it is too big beside the title
        fontSize: 'lg',
        // about 75 characters a line (a `ch` is wider than the average letter)
        maxWidth: '[62ch]',
        '--md-h1': '1.375',
        '--md-h2': '1.25',
        '--md-h3': '1.125',
        // larger text needs more air around it (padding: the margins are the callers')
        paddingTop: '2',
        paddingBottom: '4',
      },
    },
  },
})

/** From this width of the inspector the facts stand beside the description: a page, not a dock */
const BESIDE = '@container inspector (min-width: 720px)'

const Overview = styled('div', {
  base: {
    [BESIDE]: {
      display: 'grid',
      gridTemplateColumns: '[minmax(0, 1fr) 260px]',
      // the facts, then what is under them: the description is as tall as both
      gridTemplateRows: '[auto 1fr]',
      columnGap: '10',
      alignItems: 'start',
      // the description of a page has more air around it than in a dock
      marginTop: '5',
      marginBottom: '4',
    },
  },
})

const OverviewFacts = styled('div', {
  base: {
    minWidth: '0',
    [BESIDE]: {
      gridColumn: '2',
      gridRow: '1',
      // on the first line of the description beside it
      paddingTop: '3',
    },
  },
})

const OverviewText = styled('div', {
  base: {
    minWidth: '0',
    [BESIDE]: {
      gridColumn: '1',
      gridRow: '[1 / span 2]',
    },
  },
  variants: {
    // in a dock, clear of the facts above it
    afterFacts: {
      true: {
        marginTop: '4',
        [BESIDE]: {
          marginTop: '0',
        },
      },
    },
  },
})

const OverviewAside = styled('div', {
  base: {
    minWidth: '0',
    [BESIDE]: {
      gridColumn: '2',
      gridRow: '2',
    },
  },
})

/**
 * What the inspector shows, in short: its facts (a `FactList`), its description (the children)
 * and what goes with the facts (`aside`: the links, as a section).
 * In a dock they follow each other: the facts, the description, the aside.
 * Where the inspector is wide (the expanded page) the description is the column to read,
 * and the facts stand beside it on the right, with the aside under them.
 * Without a description there is nothing to stand beside: they follow each other
 */
export function InspectorOverview({ facts, aside, children }: {
  facts: ReactNode
  aside?: ReactNode
  /** The description, see {@link InspectorDescription} */
  children?: ReactNode
}) {
  if (!children) {
    return <>{facts}{aside}</>
  }
  if (!facts && !aside) {
    return <>{children}</>
  }
  return (
    <Overview>
      {facts && <OverviewFacts>{facts}</OverviewFacts>}
      <OverviewText afterFacts={!!facts}>{children}</OverviewText>
      {aside && <OverviewAside>{aside}</OverviewAside>}
    </Overview>
  )
}

/**
 * The identifier of what the inspector shows, under its title. A long one wraps by letters
 */
export function Identifier({ children }: { children: string }) {
  return (
    <Txt caption title="Full identifier" overflowWrap="anywhere" userSelect={'all'}>
      {children}
    </Txt>
  )
}

/**
 * What an inspector in a dock shows, in a word or two ("Element", "3 relationships"), over its title.
 * Only this line is beside the buttons of the dock: the title is under them, and has the whole width
 */
export const InspectorCaption = styled('div', {
  base: {
    textStyle: 'caption',
    color: 'text.dimmed',
    display: 'flex',
    alignItems: 'center',
    // as low as the buttons, so the title below is clear of them
    minHeight: '[20px]',
    marginBottom: '1',
    paddingInlineEnd: '[var(--inspector-actions, 64px)]',
  },
})

/**
 * The title of an inspector of an element, with its mark, and its identifier under it.
 * In a dock it is under its caption and the buttons of the dock. Expanded, it is the title of a page,
 * under the parents, with the actions of the page beside it, clear of the button in the corner.
 * What it is (its kind) is not here: it is the first of its facts, in a dock and on the page
 */
export function InspectorHead({ caption, mark, title, identifier, expanded, children }: {
  /** See {@link InspectorCaption}. The page has the parents there */
  caption: string
  mark: ReactNode
  title: string
  /** An {@link Identifier} */
  identifier: ReactNode
  expanded: boolean
  /** The actions of the expanded inspector */
  children?: ReactNode
}) {
  const head = (
    <HStack
      gap="3"
      {...expanded && {
        flexWrap: 'wrap',
        minHeight: '[28px]',
        paddingTop: '3',
        paddingInlineEnd: '[var(--inspector-actions, 64px)]',
      }}
    >
      {mark}
      <styled.div minWidth="0" flex="1">
        <styled.h1
          margin="0"
          textStyle={expanded ? 'pageTitle' : 'sectionTitle'}
          color={expanded ? 'text.display' : 'text.heading'}
          overflowWrap="anywhere"
        >
          {title}
        </styled.h1>
        {identifier}
      </styled.div>
      {expanded && children}
    </HStack>
  )
  if (expanded) {
    return head
  }
  return (
    <>
      <InspectorCaption>{caption}</InspectorCaption>
      {head}
    </>
  )
}
