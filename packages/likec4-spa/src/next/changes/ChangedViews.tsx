import type { MouseEvent } from 'react'
import { viewTitle } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { useModelDiffState } from '../../components/model-diff/state'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useCurrentViewId } from '../../hooks'
import { useTab } from '../state/ctx'
import { DockBody } from '../ui/dock'
import { ViewLink } from '../ui/ViewLink'
import { DiffCounts } from './DiffCounts'

/**
 * Left dock with a model diff selected: only the views the diff changes, and how much each of them.
 * A click on the view already shown goes on to what the diff changes in it, the other tab of the dock.
 * The same in all compare modes. All the views are in the dropdown of the tab bar (`ViewsBrowser`).
 */
export function ChangedViews() {
  const tab = useTab()
  const currentViewId = useCurrentViewId()
  const { $diffs, $diffViews } = useLikeC4ProjectContext()
  const diffs = useStore($diffs)
  // the summary of a diff does not have the types of its views
  const compareViews = useStore($diffViews)
  const { diffId } = useModelDiffState()
  // some of them may be only in the diff
  const views = diffs.find(d => d.id === diffId)?.views ?? []

  const showChanges = (event: MouseEvent) => {
    // with a modifier the link opens elsewhere
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    event.preventDefault()
    tab.send({ type: 'leftDock.showChanges' })
  }

  return (
    <DockBody as="nav" aria-label="Changed views" padding="2">
      {views.map(v => {
        const compareView = compareViews?.[v.id]
        return (
          <ViewLink
            key={v.id}
            view={{ id: v.id, title: viewTitle(v) }}
            hint={v.title ?? undefined}
            onClick={v.id === currentViewId ? showChanges : undefined}>
            <DiffCounts nodes={v.nodes} edges={v.edges} />
            {compareView && <ViewIcon view={compareView} colored size={16} className={viewIconClass} />}
          </ViewLink>
        )
      })}
      {views.length === 0 && (
        <styled.p margin="0" padding="2" textStyle="caption" color="text.dimmed">The diff changes no views</styled.p>
      )}
    </DockBody>
  )
}

/** Before the title, which is the first child of the row (it takes the free width) */
const viewIconClass = css({ order: '-1', flex: 'none' })
