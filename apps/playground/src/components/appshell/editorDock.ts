import { useMediaQuery } from '@mantine/hooks'
import { useCallback, useEffect, useState } from 'react'

/**
 * How the editor panel shows: beside the diagram, closed, or over the whole page
 */
export type EditorDockMode = 'open' | 'closed' | 'full'

export const EDITOR_WIDTH = {
  default: 560,
  min: 320,
} as const

const STORAGE_KEY = 'likec4-playground-editor-dock'

interface StoredDock {
  mode: EditorDockMode
  width: number
}

function readStored(): StoredDock | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<StoredDock> | null
    if (
      value
      && (value.mode === 'open' || value.mode === 'closed' || value.mode === 'full')
      && typeof value.width === 'number'
    ) {
      return { mode: value.mode, width: value.width }
    }
  } catch {
    // a broken value starts over
  }
  return null
}

/**
 * Widest the editor gets beside the diagram: the diagram keeps a third of the window
 */
export function maxEditorWidth(): number {
  return Math.max(EDITOR_WIDTH.min, Math.round(window.innerWidth * 2 / 3))
}

export function clampEditorWidth(width: number): number {
  return Math.min(maxEditorWidth(), Math.max(EDITOR_WIDTH.min, Math.round(width)))
}

/**
 * State of the editor panel, kept for the session.
 * On a narrow window there is no room beside the diagram: the open editor covers it, and it starts closed.
 */
export function useEditorDock() {
  const narrow = useMediaQuery('(max-width: 768px)', false, { getInitialValueInEffect: false }) ?? false
  const [dock, setDock] = useState<StoredDock>(() =>
    readStored() ?? { mode: narrow ? 'closed' : 'open', width: EDITOR_WIDTH.default }
  )

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(dock))
  }, [dock])

  const toggle = useCallback(() => {
    setDock(d => ({ ...d, mode: d.mode === 'closed' ? 'open' : 'closed' }))
  }, [])
  const toggleFull = useCallback(() => {
    setDock(d => ({ ...d, mode: d.mode === 'full' ? 'open' : 'full' }))
  }, [])
  const close = useCallback(() => {
    setDock(d => ({ ...d, mode: 'closed' }))
  }, [])
  const resize = useCallback((width: number) => {
    setDock(d => ({ ...d, width: clampEditorWidth(width) }))
  }, [])

  return {
    /** On a narrow window the open editor covers the diagram */
    mode: narrow && dock.mode === 'open' ? 'full' as const : dock.mode,
    width: dock.width,
    narrow,
    toggle,
    toggleFull,
    close,
    resize,
  }
}

export type EditorDock = ReturnType<typeof useEditorDock>
