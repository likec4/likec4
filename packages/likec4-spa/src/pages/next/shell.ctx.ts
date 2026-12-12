import type { ShellActorRef } from './shell.machine'
import { createContext } from 'react'

/**
 * The shell actor. In a file of its own, as `context/safeCtx.ts`:
 * HMR updates of the components and hooks then keep the same context object
 */
export const ShellActorContext = createContext<ShellActorRef | null>(null)
ShellActorContext.displayName = 'ShellActorContext'
