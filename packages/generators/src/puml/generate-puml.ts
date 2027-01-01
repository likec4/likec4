import type { LikeC4ViewModel } from '@likec4/core/model'
import type {
  aux,
  Color,
  ComputedEdge,
  ComputedNode,
  ElementColorValues,
  KeysOf,
  ProcessedView,
  RelationshipColorValues,
  ThemeColor,
} from '@likec4/core/types'
import type { SequenceMessage, SequenceParticipant, SequenceSyntax, SequenceView } from '../sequence/print-sequence'
import { nonexhaustive } from '@likec4/core'
import { isGroupElementKind, RichText } from '@likec4/core/types'
import { CompositeGeneratorNode, joinToNode } from 'langium/generate'
import { isEmptyish, isNullish as isNil } from 'remeda'
import { NL, toStringLF } from '../newline'
import { isSequenceView, printSequence } from '../sequence/print-sequence'
import { uniqueNames } from '../unique-names'

const capitalizeFirstLetter = (value: string) => value.charAt(0).toLocaleUpperCase() + value.slice(1)

const fqnName = (nodeId: string): string => {
  // Split on both '.' and '-' to handle dashed identifiers (e.g., payment-gateway -> PaymentGateway)
  return nodeId.split(/[.-]/).map(capitalizeFirstLetter).join('')
}

const nodeName = (node: ComputedNode): string => {
  return fqnName(node.parent ? node.id.slice(node.parent.length + 1) : node.id)
}

const pumlColor = (
  color: Color | undefined,
  customColorProvider: (colorKey: Color) => string | undefined,
  defaultColor: string = '#3b82f6',
) => {
  if (color) {
    return customColorProvider(color) ?? defaultColor
  }
  return defaultColor
}

const pumlDirection = ({ autoLayout }: ProcessedView) => {
  switch (autoLayout.direction) {
    case 'TB': {
      return 'top to bottom'
    }
    case 'BT': {
      console.warn('Bottom to top direction is not supported. Defaulting to top to bottom.')
      return 'top to bottom'
    }
    case 'LR': {
      return 'left to right'
    }
    case 'RL': {
      console.warn('Right to left direction is not supported. Defaulting to left to right.')
      return 'left to right'
    }
  }
}

const pumlShape = ({ shape }: ComputedNode) => {
  switch (shape) {
    case 'queue':
    case 'rectangle':
    case 'person': {
      return shape
    }
    case 'storage':
    case 'cylinder': {
      return 'database' as const
    }
    case 'component': {
      return 'component' as const
    }
    case 'document':
    case 'mobile':
    case 'bucket':
    case 'agent':
    case 'browser': {
      return 'rectangle' as const
    }
    default:
      nonexhaustive(shape)
  }
}

const escapeLabel = (label: string | null | undefined) =>
  isEmptyish(label) ? null : JSON.stringify(label)
    .slice(1, -1)
    .replace(/\\"/g, '"') // Unescape double quotes - PUML does not support escaped double quotes

// escaped like element titles, so a title with a line break stays on one line
const printTitle = (viewmodel: LikeC4ViewModel<aux.Unknown>): CompositeGeneratorNode =>
  new CompositeGeneratorNode().append('title "', escapeLabel(viewmodel.titleOrId) ?? '', '"', NL)

const pumlParticipant = ({ shape }: SequenceParticipant) => {
  switch (shape) {
    case 'person':
      return 'actor'
    case 'queue':
      return 'queue'
    case 'storage':
    case 'cylinder':
      return 'database'
    default:
      return 'participant'
  }
}

const pumlMessageText = ({ label, technology }: SequenceMessage['edge']): string => {
  const text = escapeLabel(label || technology)
  if (!text) {
    return ''
  }
  const withTechnology = label && technology && technology !== label
  return ` : ${text}${withTechnology ? `\\n<size:8>[${escapeLabel(technology)}]</size>` : ''}`
}

/**
 * Commands that PlantUML runs instead of drawing a message, e.g. `Title -> Web`.
 */
const SEQUENCE_COMMANDS = /^(caption|footer|header|legend|mainframe|title)$/i

// `~` escapes `#` and `-`, which start a color or an arrow at the beginning of a block title
const toBlockTitle = (text: string): string => text.replace(/\s*\n\s*/g, ' ').replace(/^[#-]/, '~$&')

const pumlLine = (keyword: string, title: string): string => title ? `${keyword} ${toBlockTitle(title)}` : keyword

const pumlSequence: SequenceSyntax = {
  toName: id => {
    const name = fqnName(id)
    return SEQUENCE_COMMANDS.test(name) ? `${name}_` : name
  },
  participant: (node, name) => {
    const technology = escapeLabel(node.technology)
    const label = escapeLabel(node.title) + (technology ? `\\n<size:10>[${technology}]</size>` : '')
    // a double quote would end the label
    return `${pumlParticipant(node)} "${label.replaceAll('"', `'`)}" as ${name}`
  },
  message: ({ source, target, edge, isDashed }) =>
    `${source} ${isDashed ? '-->' : '->'} ${target}${pumlMessageText(edge)}`,
  openBlock: (type, title) =>
    // PlantUML has no `try`, but a `group` can have any name and branches
    type === 'try'
      ? pumlLine('group try', title && `[${title}]`)
      : pumlLine(type, title),
  nextBranch: (type, title) => {
    switch (type) {
      case 'else':
        return pumlLine('else', title)
      case 'parallel':
        return 'else'
      case 'catch':
      case 'finally':
        return pumlLine(`else ${type}`, title)
      default:
        nonexhaustive(type)
    }
  },
}

function generatePumlSequence(
  viewmodel: LikeC4ViewModel<aux.Unknown>,
  view: SequenceView,
): string {
  return toStringLF(
    new CompositeGeneratorNode()
      .append('@startuml', NL)
      .append(printTitle(viewmodel))
      // also tells PlantUML that this is a sequence diagram, `actor` and `database` exist in others too
      .append('hide footbox', NL, NL)
      .append(printSequence(viewmodel, view, pumlSequence))
      .append('@enduml', NL),
  )
}

/**
 * Generates a PlantUML component diagram, or a sequence diagram for dynamic views with `variant sequence`.
 */
export function generatePuml(viewmodel: LikeC4ViewModel<aux.Unknown>) {
  const view = viewmodel.$view
  if (isSequenceView(view)) {
    return generatePumlSequence(viewmodel, view)
  }
  const colors = viewmodel.$model.$styles.theme.colors
  const { nodes, edges } = view

  const elementColorProvider = (key: KeysOf<ElementColorValues>) => (colorKey: Color) =>
    colorKey in colors ? colors[colorKey as ThemeColor].elements[key] : undefined
  const relationshipsColorProvider = (key: KeysOf<RelationshipColorValues>) => (colorKey: Color) =>
    colorKey in colors ? colors[colorKey as ThemeColor].relationships[key] : undefined

  // PlantUML merges elements with the same name, and names are PascalCased ids,
  // e.g. `payment.gateway` and `payment-gateway` are both `PaymentGateway`
  const names = uniqueNames(nodes.map(n => n.id), fqnName)
  const pumlName = (node: ComputedNode): string => names.get(node.id) ?? fqnName(node.id)

  const printHeader = () => {
    return printTitle(viewmodel)
      .append(pumlDirection(view), ' direction', NL)
  }

  const printTheme = () => {
    return new CompositeGeneratorNode()
      .append('hide stereotype', NL)
      .append('skinparam ranksep ', '60', NL)
      .append('skinparam nodesep ', '30', NL)
      .append('skinparam {', NL)
      .indent({
        indentedChildren: indent =>
          indent
            .append('arrowFontSize ', '10', NL)
            .append('defaultTextAlignment ', 'center', NL)
            .append('wrapWidth ', '200', NL)
            .append('maxMessageSize ', '100', NL)
            .append('shadowing ', 'false', NL),
        indentation: 2,
      })
      .append('}', NL)
  }

  const printStereotypes = (node: ComputedNode): CompositeGeneratorNode => {
    const shape = pumlShape(node)
    const fqn = pumlName(node)

    return new CompositeGeneratorNode()
      .append('skinparam ', shape, '<<', fqn, '>>', '{', NL)
      .indent({
        indentedChildren: indent =>
          indent
            .append('BackgroundColor ', pumlColor(node.color, elementColorProvider('fill')), NL)
            .append(
              'FontColor ',
              pumlColor(node.color, elementColorProvider('hiContrast'), '#FFFFFF'),
              NL,
            )
            .append('BorderColor ', pumlColor(node.color, elementColorProvider('stroke')), NL),
        indentation: 2,
      })
      .append('}', NL)
  }

  const printNode = (node: ComputedNode): CompositeGeneratorNode => {
    const shape = pumlShape(node)
    const fqn = pumlName(node)
    const label = escapeLabel(node.title) || nodeName(node)
    const tech = escapeLabel(node.technology)

    // Refs in markdown (`[[fqn]]`) are resolved to titles by the model
    const description = RichText.from(node.description, viewmodel.$model.resolveMarkdownRef)

    return new CompositeGeneratorNode()
      .append(shape, ' ')
      .append('"')
      .append('==', label)
      .appendIf(!!tech, `\\n<size:10>[`, tech!, ']</size>')
      .appendIf(description.nonEmpty, `\\n\\n`, escapeLabel(description.text)!)
      .append('"', ' <<', fqn, '>> ', 'as ', fqn, NL)
  }

  const printBoundary = (node: ComputedNode): CompositeGeneratorNode => {
    // A group without a title gets a blank label: its id is internal, and PlantUML does not accept an empty one
    const label = escapeLabel(node.title) || (isGroupElementKind(node) ? ' ' : nodeName(node))
    const fqn = pumlName(node)

    return new CompositeGeneratorNode()
      .append('rectangle "', label, '" <<', fqn, '>> as ', fqn, ' {', NL)
      .indent({
        indentedChildren: indent =>
          indent
            .append(
              'skinparam ',
              'RectangleBorderColor<<',
              fqn,
              '>> ',
              pumlColor(node.color, elementColorProvider('fill')),
              NL,
            )
            .append(
              'skinparam ',
              'RectangleFontColor<<',
              fqn,
              '>> ',
              pumlColor(node.color, elementColorProvider('fill')),
              NL,
            )
            .append('skinparam ', 'RectangleBorderStyle<<', fqn, '>> ', 'dashed', NL, NL)
            .append(joinToNode(
              nodes.filter(n => n.parent === node.id),
              c => c.children.length > 0 ? printBoundary(c) : printNode(c),
            )),
        indentation: 2,
      })
      .append('}', NL)
  }

  const printEdge = (edge: ComputedEdge): CompositeGeneratorNode => {
    const tech = edge.technology || ''
    const label = edge.label || tech
    const color = pumlColor(edge.color, relationshipsColorProvider('line'), '#777777')

    const withColor = (text: string) => `<color:${color}>${text.replaceAll('"', `'`)}`

    const out = new CompositeGeneratorNode()
      .append(
        names.get(edge.source),
        ' .[',
        color,
        ',thickness=2].> ',
        names.get(edge.target),
      )

    if (label || tech) {
      out.append(
        ' : ',
        // Prepend color to each line
        label
          .split('\n')
          .map(l => isEmptyish(l) ? l : withColor(l))
          .join('\\n'),
      )
      // Append technology if it exists and is different from the label
      if (tech && tech !== label) {
        out.append('\\n<size:8>[', withColor(tech), ']</size>')
      }
    }

    return out.append(NL)
  }

  return toStringLF(
    new CompositeGeneratorNode()
      .append('@startuml', NL)
      .append(printHeader(), NL)
      .append(printTheme(), NL)
      .append(
        joinToNode(
          nodes.filter(n => n.children.length == 0),
          n => printStereotypes(n),
          {
            appendNewLineIfNotEmpty: true,
          },
        ),
      )
      .append(
        joinToNode(
          nodes.filter(n => isNil(n.parent)),
          n => n.children.length > 0 ? printBoundary(n) : printNode(n),
          {
            appendNewLineIfNotEmpty: true,
          },
        ),
      )
      .appendIf(
        edges.length > 0,
        NL,
        joinToNode(edges, e => printEdge(e), {
          appendNewLineIfNotEmpty: true,
        }),
      )
      .append(`@enduml`, NL),
  )
}
