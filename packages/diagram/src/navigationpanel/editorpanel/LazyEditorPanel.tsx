import { lazy, Suspense, useState } from 'react'
import { useEnabledFeatures } from '../../context/DiagramFeatures'

const EditorPanel = /* @__PURE__ */ lazy(async () => {
  const { EditorPanel } = await import('./EditorPanel')
  return { default: EditorPanel }
})

/**
 * {@link EditorPanel}, loaded when the diagram is editable for the first time: most diagrams are read-only.
 * After that it stays mounted, to animate its exit
 */
export function LazyEditorPanel() {
  const { enableReadOnly } = useEnabledFeatures()
  const [wasEditable, setWasEditable] = useState(!enableReadOnly)
  if (!enableReadOnly && !wasEditable) {
    setWasEditable(true)
  }
  if (!wasEditable) {
    return null
  }
  return (
    <Suspense fallback={null}>
      <EditorPanel />
    </Suspense>
  )
}
