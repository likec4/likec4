import { nonNullable } from '@likec4/core/utils'
import { useCallbackRef } from '@likec4/diagram'
import { useRouter } from '@tanstack/react-router'
import { useHashHistory } from 'likec4:app-config'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useShellActor } from '../state/ctx'
import { encodeSharedTab } from '../state/shared-tab'
import { selectTabToShare } from '../state/shell.machine'

/**
 * Makes a link to the tab as it is on the screen now (see `SharedTab`)
 */
export function useShareLink(): () => string {
  const router = useRouter()
  const shell = useShellActor()
  const { $diffState } = useLikeC4ProjectContext()
  return useCallbackRef(() => {
    const tab = nonNullable(selectTabToShare(shell.getSnapshot()), 'no tab is shown')
    const { diffId, mode } = $diffState.get()
    const state = encodeSharedTab({
      ...tab,
      link: { ...tab.link, ...diffId && { diff: { id: diffId, mode } } },
    })
    const { publicHref } = router.buildLocation({
      to: '/project/$projectId/next/$viewId/share/',
      params: { projectId: tab.projectId, viewId: tab.viewId },
    })
    // not by the router: it would escape the text, which is safe in a URL as it is
    const href = `${publicHref}?state=${state}`
    return new URL(useHashHistory ? `#${href}` : href, window.location.href).href
  })
}

/**
 * Whether only this computer has a page of this host: a link to it does not open for others
 */
export function isLocalAddress(hostname: string): boolean {
  return /^(localhost|.+\.localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1?\])$/i.test(hostname)
}
