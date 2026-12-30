import { createContext } from 'react'

/**
 * Takes the element the `ZoomControls` show in, as its `ref` (see `ShellCenter`)
 */
export const ZoomControlsSlot = createContext<(slot: HTMLElement | null) => void>(() => {})
