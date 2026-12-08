import type { AnyActorRef, SnapshotFrom } from 'xstate'
import type { DiagramApi } from '../likec4diagram/state/diagram-api'
import type { DiagramMachineSnapshot } from '../likec4diagram/state/machine'
import type { DiagramActorRef, DiagramContext } from '../likec4diagram/state/types'
import { useSelector as useXstateSelector } from '@xstate/react'
import { shallowEqual } from 'fast-equals'
import { invariant } from 'motion'
import { type Context as ReactContext, type Provider, createContext, use } from 'react'
import { isFunction } from 'remeda'

const DiagramApiSafeContext = createContext<DiagramApi>(null as any)
DiagramApiSafeContext.displayName = 'DiagramApiSafeContext'

export const DiagramApiContextProvider: Provider<DiagramApi> = DiagramApiSafeContext

export function useDiagram(): DiagramApi {
  const ctx = use(DiagramApiSafeContext)
  if (ctx === null) {
    throw new Error('DiagramApi is not provided')
  }
  return ctx
}

/**
 * Helper to create a safe context for an actor
 * @example
 * ```tsx
 * const {
 *   ContextProvider: MyActorContext,
 *   useActorRef,
 *   selectSnapshot,
 *   useActorSelector
 * } = createSafeContextForActor<MyActorRef>()
 *
 * const select = selectSnapshot(
 *   s => ....,
 *   (a, b) => a === b
 * )
 *
 * // Later in component:
 * const value = useActorSelector(select)
 * ```
 */
export function createSafeContextForActor<
  A extends AnyActorRef,
  Snapshot = SnapshotFrom<A>,
  Context = Snapshot extends { context: infer C } ? C : never,
>(
  name: string,
) {
  const Ctx = createContext<A>(null as any)

  /**
   * Tuple type for selector and compare function pair
   */
  type SelectAndCompare<B> = [
    selector: (snapshot: Snapshot) => B,
    compare: (a: B, b: B) => boolean,
  ]

  type SafeContextForActor = {
    /**
     * The React context, used as provider: `<ContextProvider value={actorRef}>`
     */
    ContextProvider: ReactContext<A>

    /**
     * Hook to get the actor ref from context
     */
    useActorRef: () => A

    /**
     * @param select - Function to extract a value from the actor's snapshot
     * @param compare - Optional comparison function. If not provided, shallow equality is used.
     *                  The comparison function receives the selected value from the previous snapshot ()
     *                  and the selected value from the current snapshot. If the comparison returns true,
     *                  the component will not re-render.
     */
    selectSnapshot<T>(
      select: (state: Snapshot) => T,
      compare?: (old: NoInfer<T>, next: NoInfer<T>) => boolean,
    ): SelectAndCompare<T> & { Out: T }
    /**
     * @param select - Function to extract a value from the actor's context
     * @param compare - Optional comparison function. If not provided, shallow equality is used.
     */
    selectContext<T>(
      select: (state: Context) => T,
      compare?: (old: NoInfer<T>, next: NoInfer<T>) => boolean,
    ): SelectAndCompare<T> & { Out: T }

    useActorSelector<T>(select: (state: Snapshot) => T): T
    useActorSelector<T>(selectorCompare: SelectAndCompare<T>): T
    useActorSelector<T>(...selectorCompare: SelectAndCompare<T>): T
  }

  // -----------------
  // snapshot selector overloads
  // -----------------
  function selectSnapshot<T>(
    selector: (state: Snapshot) => T,
    compare?: (a: NoInfer<T>, b: NoInfer<T>) => boolean,
  ): SelectAndCompare<T> {
    return [
      selector,
      compare ?? shallowEqual,
    ] as SelectAndCompare<T>
  }
  // -----------------
  // context selector overloads
  // -----------------
  function selectContext<T>(
    selector: (state: Context) => T,
    compare?: (a: NoInfer<T>, b: NoInfer<T>) => boolean,
  ): SelectAndCompare<T> {
    return [
      (snapshot: Snapshot) => selector((snapshot as any).context),
      compare ?? shallowEqual,
    ] as SelectAndCompare<T>
  }
  // -----------------
  // useActorRef hook
  // -----------------
  function useActorRef(): A {
    const actorRef = use(Ctx)
    if (actorRef === null) {
      throw new Error(`${name}SafeContext is not provided `)
    }
    return actorRef
  }
  // -----------------
  // useActorSelector overloads
  // -----------------
  function useActorSelector<T>(
    selectorCompare: SelectAndCompare<T>,
  ): T
  function useActorSelector<T>(
    selector: (snapshot: Snapshot) => T,
    compare?: (a: NoInfer<T>, b: NoInfer<T>) => boolean,
  ): T
  function useActorSelector(arg1: any | any[], arg2?: any) {
    let selector, compare
    if (arg2 !== undefined) {
      ;[selector, compare] = [arg1, arg2]
    } else if (Array.isArray(arg1)) {
      ;[selector, compare] = arg1
    } else {
      selector = arg1
      compare = shallowEqual
    }
    compare ??= shallowEqual
    invariant(isFunction(selector), 'selector must be a function')
    return useXstateSelector(
      useActorRef(),
      selector,
      compare,
    )
  }

  return {
    ContextProvider: Ctx,
    selectSnapshot,
    selectContext,
    useActorSelector,
    useActorRef,
  } as SafeContextForActor
}

export const {
  ContextProvider: DiagramActorContextProvider,
  selectSnapshot: selectDiagramSnapshot,
  selectContext: selectDiagramContext,
  useActorSelector: useDiagramSelector,
  useActorRef: useDiagramActorRef,
} = createSafeContextForActor<DiagramActorRef, DiagramMachineSnapshot, DiagramContext>('DiagramActor')
