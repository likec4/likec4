import type { LikeC4ViewModel } from '@likec4/core/model'
import type {
  aux,
  ComputedDynamicView,
  DynamicViewFlow,
  LayoutedDynamicView,
  NodeId,
  ProcessedView,
} from '@likec4/core/types'
import type { Generated } from 'langium/generate'
import { nonexhaustive, nonNullable } from '@likec4/core'
import { isDynamicView } from '@likec4/core/types'
import { CompositeGeneratorNode, joinToNode } from 'langium/generate'
import { filter, isString, isTruthy, join, map, pipe } from 'remeda'
import { NL } from '../newline'
import { uniqueNames } from '../unique-names'

export type SequenceView = ComputedDynamicView | LayoutedDynamicView
type Edge = SequenceView['edges'][number]
type Block = DynamicViewFlow.SubFlow

export type SequenceParticipant = SequenceView['nodes'][number]

export interface SequenceMessage {
  source: string
  target: string
  edge: Edge
  isDashed: boolean
}

/**
 * What differs between Mermaid and PlantUML.
 * Blocks have the same structure in both: opening line, branches and `end`.
 */
export interface SequenceSyntax {
  toName(id: NodeId): string
  participant(node: SequenceParticipant, name: string): string
  message(message: SequenceMessage): string
  openBlock(type: Block['_type'], title: string): string
  nextBranch(type: Branch['type'], title: string): string
}

interface Branch {
  /** How it continues the block, not used for the first branch */
  type: 'else' | 'catch' | 'finally' | 'parallel'
  title?: string | undefined
  steps: DynamicViewFlow.Step[]
}

/**
 * Dynamic views with `variant sequence` are exported as sequence diagrams.
 * A view without steps is not, PlantUML fails on a sequence diagram without messages.
 */
export function isSequenceView(view: ProcessedView): view is SequenceView {
  return isDynamicView(view) && view.variant === 'sequence' && view.edges.length > 0
}

/**
 * Prints participants and steps, in the same order as the sequence variant in LikeC4.
 */
export function printSequence(
  viewmodel: LikeC4ViewModel<aux.Unknown>,
  view: SequenceView,
  syntax: SequenceSyntax,
): CompositeGeneratorNode {
  const { $styles, specification } = viewmodel.$model
  const defaultLine = $styles.defaults.relationship.line
  const edges = new Map<string, Edge>(view.edges.map(edge => [edge.id, edge]))
  const edgeOf = (stepId: string) => nonNullable(edges.get(stepId), `Step ${stepId} has no edge`)

  const participants = participantsOf(view)
  const columns = new Map(participants.map((node, column) => [node.id, column]))
  const names = uniqueNames(columns.keys(), syntax.toName)

  const hasOwnLine = ({ kind, line }: Edge): boolean =>
    line !== defaultLine || !!(kind && specification.relationships[kind]?.line)

  // Calls are solid and returns are dashed, as usual in sequence diagrams, unless the step has its own line
  const isDashed = (edge: Edge): boolean => {
    const isReturn = nonNullable(columns.get(edge.source)) > nonNullable(columns.get(edge.target))
    return hasOwnLine(edge) ? edge.line !== 'solid' : isReturn
  }

  const printMessage = (edge: Edge): string =>
    syntax.message({
      source: nonNullable(names.get(edge.source)),
      target: nonNullable(names.get(edge.target)),
      edge,
      isDashed: isDashed(edge),
    })

  const printBlock = (block: Block): Generated => {
    const [first, ...others] = branchesOf(block, edgeOf)
    const node = new CompositeGeneratorNode()
      .append(syntax.openBlock(block._type, joinTitles(block.title, first?.title)), NL)
      .indent({ indentedChildren: [printSteps(first?.steps ?? [])], indentation: 2 })
    for (const { type, title, steps } of others) {
      node
        .append(syntax.nextBranch(type, joinTitles(title)), NL)
        .indent({ indentedChildren: [printSteps(steps)], indentation: 2 })
    }
    return node.append('end')
  }

  const printSteps = (steps: DynamicViewFlow.Steps): Generated =>
    printLines(steps, step => isString(step) ? printMessage(edgeOf(step)) : printBlock(step))

  return new CompositeGeneratorNode()
    .append(printLines(participants, node => syntax.participant(node, nonNullable(names.get(node.id)))))
    .append(printSteps(view.flow))
}

function printLines<T>(items: readonly T[], print: (item: T) => Generated): Generated {
  return joinToNode(items, print, { appendNewLineIfNotEmpty: true })
}

function joinTitles(...titles: Array<string | undefined>): string {
  return pipe(titles, filter(isTruthy), join(': '))
}

/**
 * Elements that take part in steps. Others, like parents added with `include`, have no lifeline.
 */
function participantsOf({ nodes, edges }: SequenceView): SequenceParticipant[] {
  const ids = new Set(edges.flatMap(({ source, target }) => [source, target]))
  return [...nodes].filter(node => ids.has(node.id))
}

function branchesOf(block: Block, edgeOf: (stepId: string) => Edge): Branch[] {
  switch (block._type) {
    case 'loop':
    case 'opt':
    case 'break':
      return [{ type: 'else', steps: [...block.flow] }]
    case 'par':
      return parallelBranches(block.flow, edgeOf)
    case 'alt':
      return map(block.flow, ({ title, flow }) => ({ type: 'else', title, steps: [...flow] }))
    case 'try':
      return map([...block.flow], ({ _type, title, flow }) => ({
        type: _type === 'try-finally' ? 'finally' : 'catch',
        title,
        steps: [...flow],
      }))
    default:
      nonexhaustive(block)
  }
}

/**
 * Steps of a parallel block run at the same time, except chains like `a -> b -> c`, which stay in one branch.
 */
function parallelBranches(steps: DynamicViewFlow.Steps, edgeOf: (stepId: string) => Edge): Branch[] {
  const branches: Branch[] = []
  steps.forEach((step, index) => {
    const previous = steps[index - 1]
    const continuesChain = isString(step) && isString(previous) && edgeOf(previous).target === edgeOf(step).source
    if (continuesChain) {
      branches.at(-1)?.steps.push(step)
    } else {
      branches.push({ type: 'parallel', steps: [step] })
    }
  })
  return branches
}
