import type { DiffSummary, ProjectId, ViewId } from '@likec4/core/types'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { HoverCard } from '@mantine/core'
import { useStore } from '@nanostores/react'
import { IconGitCompare } from '@tabler/icons-react'
import { loadDiffs } from 'likec4:diffs'
import { type KeyboardEvent, memo, Suspense, use, useRef, useState } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { viewsChanged } from '../changes/model-diff'
import { newTabId } from '../state/navigation'
import { RowCaption, RowLink, RowText } from '../ui/rows'

/**
 * The number of model diffs of a project on its card, next to the drifted views (`ProjectDrifts`);
 * hover lists them, a click opens the diff in the docking shell.
 * Loads the diffs on its own, so the card renders without waiting. Nothing if they fail to load, as in the shell.
 */
export const ProjectDiffs = memo(({ projectId }: { projectId: ProjectId }) => (
  <ErrorBoundary fallback={null}>
    <Suspense fallback={null}>
      <ProjectDiffsLoaded projectId={projectId} />
    </Suspense>
  </ErrorBoundary>
))

ProjectDiffs.displayName = 'ProjectDiffs'

function ProjectDiffsLoaded({ projectId }: { projectId: ProjectId }) {
  // loadDiffs returns a stable promise
  const { $diffs } = use(loadDiffs(projectId))
  const { diffs } = useStore($diffs)
  const listRef = useRef<HTMLDivElement>(null)

  if (diffs.length === 0) {
    return null
  }
  const label = `${diffs.length} diff${diffs.length === 1 ? '' : 's'}`

  // the list opens on focus; Enter or Space moves focus into it (it is in a portal, Tab does not reach it)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      listRef.current?.querySelector<HTMLElement>('a')?.focus()
    }
  }
  return (
    <HoverCard
      openDelay={250}
      closeDelay={120}
      position="bottom-start"
      width={320}
      floatingStrategy="fixed"
      shadow="md"
      withinPortal>
      <HoverCard.Target>
        <Badge
          tabIndex={0}
          role="button"
          aria-haspopup="dialog"
          aria-label={`${label}, show the list`}
          onKeyDown={onKeyDown}>
          <IconGitCompare size={14} stroke={1.75} aria-hidden />
          {label}
        </Badge>
      </HoverCard.Target>
      <HoverCard.Dropdown className={dropdown}>
        <DropdownTitle>Model diffs</DropdownTitle>
        <DropdownList ref={listRef}>
          {diffs.map(diff => <DiffRow key={diff.id} projectId={projectId} diff={diff} />)}
        </DropdownList>
      </HoverCard.Dropdown>
    </HoverCard>
  )
}

/**
 * Opens the first view the diff changes, compared with the diff
 */
function DiffRow({ projectId, diff }: { projectId: ProjectId; diff: DiffSummary }) {
  const [tab] = useState(newTabId)
  return (
    <RowLink
      to="/project/$projectId/next/$viewId/"
      params={{ projectId, viewId: diff.views[0]?.id ?? ('index' as ViewId) }}
      search={{ tab, diff: diff.id }}>
      <RowText>
        <span>{diff.title ?? diff.id}</span>
        <RowCaption>{viewsChanged(diff)}</RowCaption>
      </RowText>
    </RowLink>
  )
}

/** The shape of the badge of the drifted views, in neutral colors: a diff is not a problem to solve */
const Badge = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.5',
    width: 'fit-content',
    marginLeft: '[-10px]',
    paddingY: '[3px]',
    paddingX: '2.5',
    borderRadius: 'pill',
    fontSize: 'sm',
    fontWeight: 'medium',
    color: 'text',
    cursor: 'default',
    backgroundColor: '[color-mix(in oklab, var(--colors-text) 7%, var(--colors-surface-default))]',
    boxShadow: '[inset 0 0 0 1px color-mix(in oklab, var(--colors-text) 16%, var(--colors-surface-default))]',
    '& > svg': { flex: 'none', color: 'text.dimmed' },
    _focusVisible: {
      outline: '[2px solid {colors.border.focus}]',
      outlineOffset: '[2px]',
    },
  },
})

const dropdown = css({
  padding: '1.5',
})

const DropdownTitle = styled('div', {
  base: {
    paddingInline: '2',
    paddingBlock: '1',
    textStyle: 'caption',
  },
})

const DropdownList = styled('div', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1',
    maxHeight: '[280px]',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
})
