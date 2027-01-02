import type { DeploymentFqn, Fqn, NodeId, RelationId, ViewId } from '@likec4/core/types'
import {
  type ActorRef,
  type SnapshotFrom,
  type StateMachine,
  assertEvent,
  assign,
  enqueueActions,
  setup,
} from 'xstate'
import { findNodeToFocus, typedSystem } from '../likec4diagram/state/utils'

export type SearchActorEvent =
  | { type: 'open'; search?: string | undefined }
  | { type: 'close' }
  | { type: 'reset' }
  | { type: 'change.search'; search: string }
  | { type: 'pickview.open'; elementFqn: Fqn }
  | { type: 'pickview.open.deployment'; deploymentFqn: DeploymentFqn }
  | { type: 'pickview.open.relationship'; relationId: RelationId }
  | { type: 'navigate.to'; viewId: ViewId; focusOnElement?: Fqn | undefined; focusOnNode?: NodeId | undefined }
  | { type: 'animation.presence.end' } // Event when presence transition (close) animation ends
  | { type: 'pickview.close' }

export interface SearchContext {
  openedWithSearch: string | null
  searchValue: string
  pickViewFor: Fqn | null
  pickViewForDeployment: DeploymentFqn | null
  pickViewForRelationship: RelationId | null

  navigateTo: {
    viewId: ViewId
    focusOnElement?: Fqn | undefined
    focusOnNode?: NodeId | undefined
  } | null
}

const _searchActorLogic = setup({
  types: {
    context: {} as SearchContext,
    events: {} as SearchActorEvent,
  },
  delays: {
    // Maximum time to wait for animation
    'MAX_WAIT_ANIMATION_END': 1000,
  },
  actions: {
    'assign navigateTo': assign(({ event }) => {
      assertEvent(event, ['navigate.to'])
      return {
        navigateTo: {
          viewId: event.viewId,
          focusOnElement: event.focusOnElement,
          focusOnNode: event.focusOnNode,
        },
      }
    }),
    'change searchValue': assign({
      searchValue: ({ event, context }) => {
        assertEvent(event, ['change.search', 'open'])
        return event.search ?? context.searchValue
      },
    }),
    'reset: navigateTo': assign(() => ({
      navigateTo: null,
    })),
    'reset: pickViewFor': assign(() => ({
      pickViewFor: null,
      pickViewForDeployment: null,
      pickViewForRelationship: null,
    })),
    'reset: searchValue': assign({
      searchValue: '',
    }),
  },
}).createMachine({
  id: 'search',
  context: {
    openedWithSearch: null,
    searchValue: '',
    pickViewFor: null,
    pickViewForDeployment: null,
    pickViewForRelationship: null,
    navigateTo: null,
  },
  initial: 'inactive',
  states: {
    inactive: {
      entry: [
        'reset: navigateTo',
        'reset: pickViewFor',
      ],
      on: {
        'open': {
          target: 'opened',
          actions: [
            assign({
              openedWithSearch: ({ event }) => event.search ?? null,
              searchValue: ({ event, context }) => event.search ?? context.searchValue,
            }),
          ],
        },
      },
    },
    opened: {
      on: {
        'open': {
          actions: 'change searchValue',
        },
        'change.search': {
          actions: 'change searchValue',
        },
        'pickview.open': {
          target: 'pickView',
          actions: assign({
            pickViewFor: ({ event }) => event.elementFqn,
          }),
        },
        'pickview.open.deployment': {
          target: 'pickView',
          actions: assign({
            pickViewForDeployment: ({ event }) => event.deploymentFqn,
          }),
        },
        'pickview.open.relationship': {
          target: 'pickView',
          actions: assign({
            pickViewForRelationship: ({ event }) => event.relationId,
          }),
        },
        'navigate.to': {
          target: 'waitAnimationEnd',
          actions: 'assign navigateTo',
        },
        'close': {
          target: 'inactive',
        },
      },
    },
    pickView: {
      on: {
        'pickview.close': {
          target: 'opened',
          actions: 'reset: pickViewFor',
        },
        'navigate.to': {
          target: 'waitAnimationEnd',
          actions: 'assign navigateTo',
        },
        'close': {
          target: 'inactive',
        },
      },
    },
    /**
     * Wait for animation end before triggering navigation
     * Otherwise, there could be weird artifacts when navigating to large diagrams.
     */
    waitAnimationEnd: {
      on: {
        'animation.presence.end': {
          target: 'inactive',
          actions: enqueueActions(({ context, system, enqueue }) => {
            const navigateTo = context.navigateTo
            if (!navigateTo) return

            const diagramActor = typedSystem(system).diagramActorRef
            const { view, xynodes } = diagramActor.getSnapshot().context
            // If we need to focus on an element, we should not navigate to the view
            // as it will cause the view to be re-rendered and the focus will be lost
            const nodeToFocus = view.id === navigateTo.viewId ? findNodeToFocus(xynodes, navigateTo) : null
            if (nodeToFocus) {
              enqueue.sendTo(diagramActor, {
                type: 'focus.node',
                nodeId: nodeToFocus.id as NodeId,
                autoUnfocus: true,
              })
              return
            }
            enqueue.sendTo(diagramActor, {
              type: 'navigate.to',
              ...navigateTo,
            })
          }),
        },
      },
      after: {
        MAX_WAIT_ANIMATION_END: {
          target: 'inactive',
        },
      },
    },
  },
  on: {
    'reset': {
      actions: [
        'reset: pickViewFor',
        'reset: searchValue',
      ],
      target: '.inactive',
    },
  },
})

export interface SearchActorLogic extends
  StateMachine<
    SearchContext,
    SearchActorEvent,
    {},
    any,
    any,
    any,
    any,
    'inactive' | 'opened' | 'pickView' | 'waitAnimationEnd',
    never,
    never,
    any,
    any,
    any,
    any
  >
{
}
export const searchActorLogic: SearchActorLogic = _searchActorLogic as any

export type SearchActorSnapshot = SnapshotFrom<SearchActorLogic>
export interface SearchActorRef extends ActorRef<SearchActorSnapshot, SearchActorEvent> {}
