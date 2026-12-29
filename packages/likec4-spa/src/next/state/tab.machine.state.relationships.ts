import { nonNullable } from '@likec4/core/utils'
import { assertEvent, assign, sendTo } from 'xstate'
import { machine } from './tab.machine.setup'

const resetRelationships = () => machine.assign({ relationships: null })

const resetRelationshipDetails = () => machine.assign({ relationshipDetails: null })

const assignBrowser = () =>
  machine.assign({
    relationships: ({ event }) => {
      assertEvent(event, 'diagram.openRelationshipsBrowser')
      return { subject: event.subject, scope: event.scope }
    },
  })

const assignDetails = () =>
  machine.assign({
    relationshipDetails: ({ event }) => {
      assertEvent(event, 'diagram.openRelationshipDetails')
      return event.params
    },
  })

/**
 * The relationships browser and the relationship details, over the diagram
 */
export const relationships = machine.createStateConfig({
  initial: 'closed',
  states: {
    closed: {
      // opens with the tab, if asked
      always: {
        guard: ({ context }) => context.relationships !== null || context.relationshipDetails !== null,
        target: 'opened',
      },
      on: {
        'diagram.openRelationshipsBrowser': {
          target: 'opened',
          actions: assignBrowser(),
        },
        'diagram.openRelationshipDetails': {
          target: 'opened',
          actions: assignDetails(),
        },
      },
    },
    // The browser, the details, or both (the details over the browser): a pinned inspector is put away meanwhile
    // (see the `pinned` state of the inspector)
    opened: {
      type: 'parallel',
      // both closed: nothing covers the diagram
      always: {
        guard: ({ context }) => context.relationships === null && context.relationshipDetails === null,
        target: 'closed',
      },
      on: {
        'diagram.walkthroughStarted': {
          target: 'closed',
          actions: assign({ relationships: null, relationshipDetails: null }),
        },
      },
      states: {
        browser: {
          initial: 'closed',
          states: {
            closed: {
              always: {
                guard: ({ context }) => context.relationships !== null,
                target: 'opened',
              },
              on: {
                'diagram.openRelationshipsBrowser': {
                  target: 'opened',
                  actions: assignBrowser(),
                },
              },
            },
            opened: {
              invoke: {
                id: 'relationshipsBrowser',
                src: 'relationshipsBrowser',
                // opened only with a request
                input: ({ context }) => ({
                  ...nonNullable(context.relationships, 'relationships browser opened with no subject'),
                  viewId: context.view.id,
                  closeable: true,
                  enableChangeScope: true,
                  enableSelectSubject: true,
                }),
                onDone: {
                  target: 'closed',
                  actions: assign({ relationships: null }),
                },
              },
              on: {
                // already open: shows the other subject, as the overlay does
                'diagram.openRelationshipsBrowser': {
                  actions: [
                    assignBrowser(),
                    sendTo('relationshipsBrowser', ({ context, event }) => ({
                      type: 'navigate.to' as const,
                      subject: event.subject,
                      viewId: context.view.id,
                    })),
                    sendTo('relationshipsBrowser', ({ event }) => ({
                      type: 'change.scope' as const,
                      scope: event.scope,
                    })),
                  ],
                },
                'relationships.close': {
                  target: 'closed',
                  actions: resetRelationships(),
                },
                // its own close button (the details have theirs)
                'close': {
                  guard: ({ event }) => event.actorId !== 'relationshipDetails',
                  target: 'closed',
                  actions: resetRelationships(),
                },
                'relationshipsBrowser.openSource': {
                  actions: ({ context, event }) =>
                    context.diagram.send({ type: 'open.source', relation: event.relation }),
                },
                // through the diagram, as if it asked: the details open over the browser
                'relationshipsBrowser.openRelationshipDetails': {
                  actions: ({ context, event }) =>
                    context.diagram.send({
                      type: 'open.relationshipDetails',
                      params: { source: event.source, target: event.target },
                    }),
                },
              },
            },
          },
        },
        details: {
          initial: 'closed',
          states: {
            closed: {
              always: {
                guard: ({ context }) => context.relationshipDetails !== null,
                target: 'opened',
              },
              on: {
                'diagram.openRelationshipDetails': {
                  target: 'opened',
                  actions: assignDetails(),
                },
              },
            },
            opened: {
              invoke: {
                id: 'relationshipDetails',
                src: 'relationshipDetails',
                // opened only with a request
                input: ({ context }) => ({
                  ...nonNullable(context.relationshipDetails, 'relationship details opened with no subject'),
                  viewId: context.view.id,
                }),
                onDone: {
                  target: 'closed',
                  actions: assign({ relationshipDetails: null }),
                },
              },
              on: {
                // already open: shows the other relationships, as the overlay does
                'diagram.openRelationshipDetails': {
                  actions: [
                    assignDetails(),
                    sendTo('relationshipDetails', ({ event }) => ({
                      type: 'navigate.to' as const,
                      params: event.params,
                    })),
                  ],
                },
                'diagram.openRelationshipsBrowser': {
                  target: 'closed',
                  actions: resetRelationshipDetails(),
                },
                'relationshipDetails.close': {
                  target: 'closed',
                  actions: resetRelationshipDetails(),
                },
                'close': {
                  guard: ({ event }) => event.actorId === 'relationshipDetails',
                  target: 'closed',
                  actions: resetRelationshipDetails(),
                },
                'relationshipDetails.openSource': {
                  actions: ({ context, event }) =>
                    context.diagram.send({ type: 'open.source', relation: event.relation }),
                },
              },
            },
          },
        },
      },
    },
  },
})
