import { type PropsWithChildren, type RefObject, createContext, use, useMemo, useRef } from 'react'

/** What the outline lists: all steps, or only the card of the one the walkthrough is on */
export type OutlineSteps = 'all' | 'current'

interface OutlineHostContext {
  /**
   * Whether the outline has its own controls: the title and the progress, the step buttons, the close button.
   * Without them the active step has the button to the next one.
   */
  readonly controls: boolean
  readonly steps: OutlineSteps
  /**
   * The button to the next step was pressed with the focus on it: the button of that step takes the focus
   */
  readonly moveFocusRef: RefObject<boolean>
}

const Context = createContext<OutlineHostContext>({
  controls: true,
  steps: 'all',
  moveFocusRef: { current: false },
})

/** Tells the outline what its host has of the walkthrough controls */
export function OutlineHost({ controls, steps, children }: PropsWithChildren<{
  controls: boolean
  steps: OutlineSteps
}>) {
  const moveFocusRef = useRef(false)
  const value = useMemo(() => ({ controls, steps, moveFocusRef }), [controls, steps])
  return <Context value={value}>{children}</Context>
}

export function useOutlineHost(): OutlineHostContext {
  return use(Context)
}
