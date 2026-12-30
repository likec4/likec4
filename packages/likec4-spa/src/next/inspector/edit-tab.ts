import { selectDiagramSnapshot, selectEditToggle, useDiagramSelector } from '@likec4/diagram'
import { atom } from 'nanostores'
import { useEffect } from 'react'

/** The tabs of an inspector while the diagram is edited: the style of the node, or all the rest */
export type EditTab = 'styles' | 'details'

/**
 * The tab picked. One for all inspectors: it stays while other nodes are picked,
 * also when their inspector is another one (of a deployment node after an instance)
 */
export const $editTab = atom<EditTab>('styles')

const selectIsEditing = selectDiagramSnapshot(s => selectEditToggle(s).editing)

/** Each time the editing starts, the styles are first again. For what stays mounted while the inspectors change */
export function useResetEditTab(): void {
  const editing = useDiagramSelector(selectIsEditing)
  useEffect(() => {
    if (!editing) {
      $editTab.set('styles')
    }
  }, [editing])
}
