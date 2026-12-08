import type { EditorActorRef } from '../editor/actor/machine'
import type { EditorActorStateTag } from '../editor/actor/types'
import { useRafState } from '@react-hookz/web'
import { useEffect } from 'react'
import { selectDiagramSnapshot, useDiagramSelector } from './useDiagram'

const select = selectDiagramSnapshot(
  s => s.children.editor ?? null,
  Object.is,
)

export function useEditorActorRef(): EditorActorRef | null {
  return useDiagramSelector(select)
}

export function useEditorActorStateHasTag(tag: EditorActorStateTag) {
  const editorActor = useEditorActorRef()
  const [hasTag, setHasTag] = useRafState(() => editorActor?.getSnapshot().hasTag(tag) ?? false)
  useEffect(() => {
    if (!editorActor) {
      return
    }
    const subscription = editorActor
      .select(s => s.status === 'active' && s.hasTag(tag))
      .subscribe(
        hasTag => setHasTag(hasTag),
        error => {
          console.error('Error in editor actor tag subscription:', error)
        },
        () => {
          setHasTag(false)
        },
      )
    return () => {
      subscription.unsubscribe()
    }
  }, [editorActor, tag])
  return editorActor ? hasTag : false
}

/**
 * Check if the editor actor is in the 'busy' state
 * (i.e. syncing with the backend)
 */
export function useEditorIsBusy() {
  const editorActor = useEditorActorRef()
  const [isBusy, setIsBusy] = useRafState(false)

  useEffect(() => {
    if (!editorActor) {
      return
    }

    let timeout: number | null = null
    let lastValue: boolean | null = null

    const throttleUpdate = (next: boolean) => {
      // First emit - set the initial value immediately, don't debounce
      if (lastValue === null) {
        setIsBusy(lastValue = next)
        return
      }
      lastValue = next
      timeout ??= window.setTimeout(() => {
        timeout = null
        setIsBusy(lastValue ?? false)
      }, 250)
    }

    const clearBusyTimeout = () => {
      if (timeout) {
        clearTimeout(timeout)
        timeout = null
      }
    }

    const subscription = editorActor
      .select(s => s.status === 'active' && s.hasTag('busy'))
      .subscribe(
        throttleUpdate,
        error => {
          console.error('Error in editor actor busy subscription:', error)
        },
        () => {
          setIsBusy(false)
          clearBusyTimeout()
        },
      )
    return () => {
      subscription.unsubscribe()
      clearBusyTimeout()
    }
  }, [editorActor, setIsBusy])
  return editorActor ? isBusy : false
}
