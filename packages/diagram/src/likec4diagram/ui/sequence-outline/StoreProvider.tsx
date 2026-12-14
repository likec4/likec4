import type { DynamicViewFlow, scalar } from '@likec4/core/types'
import type { DiagramActorSnapshot } from '../../state/types'
import type { CollapsedFlows, OutlineTreeNodes } from './types'
import {
  type StepPath,
  dynamicViewFlow,
  flowAncestors,
  invariant,
  isDynamicView,
  nonNullable,
} from '@likec4/core'
import { extractViewTitleFromPath } from '@likec4/core/model'
import {
  type StoreFromStoreLogicCreator,
  createStoreLogic,
  useSelector as useXstateStoreSelector,
  useStore,
} from '@xstate/store-react'
import { shallowEqual } from 'fast-equals'
import { type PropsWithChildren, createContext, use, useEffect, useState } from 'react'
import { selectDiagramContext, useDiagramActorRef, useDiagramSelector } from '../../../hooks/safeContext'
import { roundDpr } from '../../../utils'
import { buildTree } from './tree'

/**
 * What the outline reads from the diagram while a walkthrough is running.
 */
interface SequenceOutlineInput {
  readonly flow: DynamicViewFlow
  /** Step the walkthrough is on */
  readonly activeStep: StepPath
  /** Global number (1-based) of the active step */
  readonly stepNum: number
  readonly title: string
  readonly description: scalar.MarkdownOrString | null
  readonly outlinePanelWidth: number
  readonly collapsed: CollapsedFlows
  /** Previous step, skipping collapsed sub-flows */
  readonly prev: StepPath | null
  /** Next step, skipping collapsed sub-flows */
  readonly next: StepPath | null
}

/**
 * Context of the outline store: the input plus what is derived from it.
 */
export interface SequenceOutlineContext extends SequenceOutlineInput {
  /** Number of steps in the flow, nested ones included */
  readonly stepCount: number
  /** Sub-flows the active step is nested inside, outermost first */
  readonly ancestors: readonly StepPath[]
  readonly outlineTree: OutlineTreeNodes
}

/**
 * Reads the outline input from the diagram context, or null when no walkthrough is running.
 * A `[selector, compare]` pair, like every {@link selectDiagramContext}.
 */
const selectInput = selectDiagramContext((s): SequenceOutlineInput | null => {
  const activeWalkthrough = s.activeWalkthrough
  if (!activeWalkthrough) {
    return null
  }
  const activeStep = activeWalkthrough.stepId
  invariant(isDynamicView(s.view), 'View is not a dynamic view')
  const flow = dynamicViewFlow(s.view)
  const { prev, next } = flow.prevAndNext(
    activeStep,
    ({ id }) => s.collapsedSequenceFlows[id] ?? false,
  )
  return {
    flow,
    activeStep,
    stepNum: s.xyedges.find((e) => e.data.id === activeStep)?.data.stepnum ?? 1,
    title: extractViewTitleFromPath(s.view.title ?? 'Untitled'),
    description: s.view.description,
    outlinePanelWidth: activeWalkthrough.outlinePanelWidth,
    collapsed: s.collapsedSequenceFlows,
    prev,
    next,
  }
})

const selectIsActiveWalkthrough = selectDiagramContext(s => !!s.activeWalkthrough)

const logic = createStoreLogic({
  context: ({ input }: { input: SequenceOutlineInput }): SequenceOutlineContext => ({
    ...input,
    stepCount: input.flow.stepsCount,
    ancestors: flowAncestors(input.activeStep),
    outlineTree: buildTree(input.flow),
  }),
  on: {
    updateInput: (context, { input }: { input: SequenceOutlineInput }): SequenceOutlineContext => ({
      ...input,
      stepCount: input.flow.stepsCount,
      ancestors: input.activeStep == context.activeStep ? context.ancestors : flowAncestors(input.activeStep),
      outlineTree: input.flow === context.flow ? context.outlineTree : buildTree(input.flow),
    }),
  },
  selectors: {
    outlinePanelWidth: (context) => roundDpr(context.outlinePanelWidth),
    activeDepth: (context) => context.ancestors.length,
    collapsed: (context) => context.collapsed,
    outlineTree: (context) => context.outlineTree,
  },
})
type SequenceOutlineStore = StoreFromStoreLogicCreator<typeof logic>

/**
 * Provides the outline store while a walkthrough is running, and renders nothing otherwise.
 */
export function StoreProvider({ children }: PropsWithChildren<{}>) {
  const isActive = useDiagramSelector(selectIsActiveWalkthrough)
  if (!isActive) {
    return null
  }

  return (
    <StoreGuard>
      {children}
    </StoreGuard>
  )
}

const Context = createContext<SequenceOutlineStore>({} as any)

function StoreGuard({ children }: PropsWithChildren<{}>) {
  const actorRef = useDiagramActorRef()
  const [initial] = useState(() => {
    const [select] = selectInput
    return {
      input: nonNullable(select(actorRef.getSnapshot()), 'No active walkthrough'),
    }
  })
  const store = useStore(logic, initial)

  // Feed the store from the diagram actor directly, without a render in between
  useEffect(() => {
    const [select, compare] = selectInput
    let last = initial.input
    const update = (snapshot: DiagramActorSnapshot) => {
      const input = select(snapshot)
      if (!input || compare(last, input)) {
        return
      }
      last = input
      store.trigger.updateInput({ input })
    }
    // Catch up on changes between the render and the subscription
    update(actorRef.getSnapshot())
    const subscription = actorRef.subscribe(update)
    return () => subscription.unsubscribe()
  }, [actorRef, store])

  return (
    <Context value={store}>
      {children}
    </Context>
  )
}

export function useSelectContext<T>(selector: (context: SequenceOutlineContext) => T): T {
  const store = use(Context)
  return useXstateStoreSelector(store, s => selector(s.context), shallowEqual)
}

export function useTrigger() {
  const store = use(Context)
  return store.trigger
}

export function useIsCollapsed(step: StepPath) {
  const store = use(Context)
  return useXstateStoreSelector(store.selectors.collapsed, collapsed => collapsed[step] ?? false)
}

export function useOutlineTree() {
  const store = use(Context)
  return useXstateStoreSelector(store.selectors.outlineTree)
}

export function useOutlinePanelWidth() {
  const store = use(Context)
  return useXstateStoreSelector(store.selectors.outlinePanelWidth)
}
