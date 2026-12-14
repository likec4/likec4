import type { EditorActorRef } from '../editor/actor/machine'
import type { EditorActorStateTag } from '../editor/actor/types'
import { useCallback, useSyncExternalStore } from 'react'
import { selectDiagramSnapshot, useDiagramSelector } from './useDiagram'

const select = selectDiagramSnapshot(
  s => s.children.editor ?? null,
  Object.is,
)

export function useEditorActorRef(): EditorActorRef | null {
  return useDiagramSelector(select)
}

/**
 * Whether the editor actor is running and its current state has the given tag.
 * Returns `false` while the editor actor is not spawned or after it stops.
 *
 * Reads the current snapshot on every render, so the value is correct on mount
 * and right after the editor actor is (re)spawned, not only after its next transition.
 */
export function useEditorActorStateHasTag(tag: EditorActorStateTag): boolean {
  const editorActor = useEditorActorRef()
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!editorActor) {
        return () => {}
      }
      // Notify on completion and errors too: the snapshot status changes, and getSnapshot returns false
      const subscription = editorActor.subscribe({
        next: onChange,
        error: onChange,
        complete: onChange,
      })
      return () => subscription.unsubscribe()
    },
    [editorActor],
  )
  const getSnapshot = useCallback(
    (): boolean => {
      if (!editorActor) {
        return false
      }
      const snapshot = editorActor.getSnapshot()
      return snapshot.status === 'active' && snapshot.hasTag(tag)
    },
    [editorActor, tag],
  )
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
