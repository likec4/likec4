import { type PropsWithChildren, type RefObject, createContext, use, useMemo, useRef } from 'react'

interface OutlineHostContext {
  /**
   * Whether the outline has its own controls: the title and the progress, the step buttons, the close button.
   * Without them the active step has the button to the next one.
   */
  readonly controls: boolean
  /**
   * The button to the next step was pressed with the focus on it: the button of that step takes the focus
   */
  readonly moveFocusRef: RefObject<boolean>
}

const Context = createContext<OutlineHostContext>({ controls: true, moveFocusRef: { current: false } })

/** Tells the outline what its host has of the walkthrough controls */
export function OutlineHost({ controls, children }: PropsWithChildren<{ controls: boolean }>) {
  const moveFocusRef = useRef(false)
  const value = useMemo(() => ({ controls, moveFocusRef }), [controls])
  return <Context value={value}>{children}</Context>
}

export function useOutlineHost(): OutlineHostContext {
  return use(Context)
}
