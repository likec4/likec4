import type { DynamicViewFlow, scalar } from '@likec4/core/types'
import type { CollapsedFlows, OutlineTreeNodes } from './types'
import {
  type StepPath,
  dynamicViewFlow,
  flowAncestors,
  invariant,
  isDynamicView,
} from '@likec4/core'
import { extractViewTitleFromPath } from '@likec4/core/model'
import {
  type StoreFromStoreLogicCreator,
  createStoreLogic,
  useSelector as useXstateStoreSelector,
  useStore,
} from '@xstate/store-react'
import { shallowEqual } from 'fast-equals'
import { type PropsWithChildren, createContext, use, useEffect } from 'react'
import { selectDiagramContext, useDiagramSelector } from '../../../hooks/safeContext'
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

/** No walkthrough is running: the outline renders nothing. */
interface NoActiveWalkthrough {
  readonly flow: null
  readonly activeStep: null
}

const selectFlow = selectDiagramContext((s): SequenceOutlineInput | NoActiveWalkthrough => {
  const activeStep = s.activeWalkthrough?.stepId ?? null
  if (activeStep) {
    invariant(isDynamicView(s.view), 'View is not a dynamic view')
    const flow = dynamicViewFlow(s.view)
    const { prev, next } = flow.prevAndNext(
      activeStep,
      ({ id }) => s.collapsedSequenceFlows[id] ?? false,
    )
    const stepNum = s.xyedges.find((e) => e.data.id === activeStep)?.data.stepnum ?? 1
    return {
      flow,
      activeStep,
      stepNum,
      title: extractViewTitleFromPath(s.view.title ?? 'Untitled'),
      description: s.view.description,
      outlinePanelWidth: s.activeWalkthrough?.outlinePanelWidth ?? 0,
      collapsed: s.collapsedSequenceFlows,
      prev,
      next,
    }
  }
  return {
    flow: null,
    activeStep: null,
  }
})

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

export function StoreProvider({ children }: PropsWithChildren<{}>) {
  const input = useDiagramSelector(selectFlow)
  if (!input.flow) {
    return null
  }

  return (
    <StoreGuard input={input}>
      {children}
    </StoreGuard>
  )
}

const Context = createContext<SequenceOutlineStore>({} as any)

function StoreGuard({ children, input }: PropsWithChildren<{ input: SequenceOutlineInput }>) {
  const store = useStore(logic, { input })
  useEffect(() => {
    store.trigger.updateInput({ input })
  }, [input])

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
