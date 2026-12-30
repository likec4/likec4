import { nonNullable } from '@likec4/core/utils'
import { useCallbackRef } from '@likec4/diagram'
import { useRouter } from '@tanstack/react-router'
import { useHashHistory } from 'likec4:app-config'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useShellActor } from '../state/ctx'
import { SharedTabCodec } from '../state/shared-tab'
import { selectTabToShare } from '../state/shell.machine'
import { SAVED_TAB_VERSION } from '../state/tab.state'

/**
 * Makes a link to the tab as it is on the screen now (see `SharedTabCodec`)
 */
export function useShareLink(): () => string {
  const router = useRouter()
  const shell = useShellActor()
  const { $diffState } = useLikeC4ProjectContext()
  return useCallbackRef(() => {
    const tab = nonNullable(selectTabToShare(shell.getSnapshot()), 'no tab is shown')
    const { publicHref } = router.buildLocation({
      to: '/project/$projectId/next/$viewId/share/',
      params: { projectId: tab.projectId, viewId: tab.viewId },
      // the model diff is of the project, not of the tab: the URL has it, as everywhere
      search: { diff: $diffState.get().diffId ?? undefined },
    })
    const state = SharedTabCodec.encode({ ...tab, version: SAVED_TAB_VERSION })
    // not by the router: it would escape the text
    const href = `${publicHref}${publicHref.includes('?') ? '&' : '?'}state=${state}`
    return new URL(useHashHistory ? `#${href}` : href, window.location.href).href
  })
}

/**
 * Whether only this computer has a page of this host: a link to it does not open for others
 */
export function isLocalAddress(hostname: string): boolean {
  return /^(localhost|.+\.localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1?\])$/i.test(hostname)
}
