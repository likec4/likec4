import type { LeftColumnActorRef } from './leftColumn.machine'
import type { ShellActorRef } from './shell.machine'
import { createSafeContextForActor } from '@likec4/diagram/custom'

/*
 * Contexts of the shell actors. In a file of their own, as `context/safeCtx.ts`:
 * HMR updates of the components and hooks then keep the same context objects.
 * Selectors compare with `shallowEqual` unless told otherwise.
 */

export const {
  ContextProvider: ShellActorContext,
  useActorRef: useShellActor,
  selectSnapshot: selectShellSnapshot,
  useActorSelector: useShellSelector,
} = createSafeContextForActor<ShellActorRef>('ShellActor')

export const {
  ContextProvider: LeftColumnActorContext,
  useActorRef: useLeftColumnActor,
  selectSnapshot: selectLeftColumnSnapshot,
  useActorSelector: useLeftColumnSelector,
} = createSafeContextForActor<LeftColumnActorRef>('LeftColumnActor')
