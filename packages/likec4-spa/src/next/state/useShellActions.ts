import type { Insets, LastSearch, LeftDockSection } from './dock'
import type { NavigateToParams } from './shell.machine'
import { useMemo } from 'react'
import { useShellActor } from './ctx'

/**
 * The events of the shell, as functions
 */
export function useShellActions() {
  const shell = useShellActor()
  return useMemo(() => ({
    setResizing: ({ resizing }: { resizing: boolean }) => shell.send({ type: 'dock.setResizing', resizing }),
    resizeLeft: ({ width }: { width: number }) => shell.send({ type: 'dock.resizeLeft', width }),
    resizeRight: ({ width }: { width: number }) => shell.send({ type: 'dock.resizeRight', width }),
    showLeftSection: ({ section }: { section: LeftDockSection }) =>
      shell.send({ type: 'dock.showLeftSection', section }),
    centerMeasured: ({ insets, shellWidth }: { insets: Insets; shellWidth: number }) =>
      shell.send({ type: 'dock.centerMeasured', insets, shellWidth }),
    openSearch: ({ request }: { request?: string } = {}) => shell.send({ type: 'dock.openSearch', request }),
    closeSearch: ({ last }: { last?: LastSearch | null } = {}) => shell.send({ type: 'dock.closeSearch', last }),
    navigateTo: (params: NavigateToParams) => shell.send({ type: 'navigateTo', params }),
  }), [shell])
}
