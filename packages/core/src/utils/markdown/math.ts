/**
 * Syntax for TeX formulas inside Markdown values:
 *
 * - `$E = mc^2$` - inline formula
 * - `$$E = mc^2$$` - display formula, also as a block with `$$` on separate lines
 * - `\$` - literal `$` (standard Markdown escaping)
 *
 * Tokenized by `micromark-extension-math` (the parser of `remark-math`), with stricter rules on top,
 * so that dollars in regular text (`$5 and $10`, `$HOME/$USER`, `US$5`) are left as is:
 * - no whitespace right after the opening and right before the closing dollars,
 *   unless a `$$…$$` formula takes whole lines
 * - no ASCII letter or digit right before the opening dollars,
 *   and no ASCII letter, digit or `{` right after the closing ones
 * - a `$$` block must be closed, and has nothing after the opening `$$`
 *
 * Formulas are not rendered here, see {@link mathToHast}.
 */
import type { Element } from 'hast'
import type { Literal } from 'mdast'
import type { CompileContext, Extension as FromMarkdownExtension, Token } from 'mdast-util-from-markdown'
import type { State as ToHastState } from 'mdast-util-to-hast'
import type { Code, Construct, Event, Extension as MicromarkExtension, State } from 'micromark-util-types'
import type { Processor } from 'unified'
import { math } from 'micromark-extension-math'
import { invariant } from '../invariant'

/**
 * mdast node for a formula.
 * `value` is the TeX source without dollars, so that `mdast-util-to-string` works as is.
 */
export interface LikeC4MathNode extends Literal {
  type: 'likec4Math'
  display: boolean
}

declare module 'mdast' {
  interface PhrasingContentMap {
    likec4Math: LikeC4MathNode
  }
  interface RootContentMap {
    likec4Math: LikeC4MathNode
  }
}

const DOLLAR = 36
const LEFT_CURLY_BRACE = 123

const syntax = math()

function getConstruct(constructs: MicromarkExtension['text']): Construct {
  const construct = constructs?.[DOLLAR]
  invariant(construct && !Array.isArray(construct), 'Expected a single math construct')
  return construct
}

function isAsciiAlphanumeric(code: Code): boolean {
  return code !== null && (
    (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
  )
}

/** micromark virtual codes of line endings are less than -2 (horizontal tab) */
function isLineEndingOrEof(code: Code): boolean {
  return code === null || code < -2
}

function isWhitespace(event: Event | undefined): boolean {
  const type = event?.[1].type
  return type === 'space' || type === 'lineEnding'
}

const textConstruct = getConstruct(syntax.text)
const flowConstruct = getConstruct(syntax.flow)

const mathText: Construct = {
  ...textConstruct,
  tokenize(effects, ok, nok) {
    const { previous, events } = this
    if (isAsciiAlphanumeric(previous)) {
      return nok
    }
    const from = events.length
    return textConstruct.tokenize.call(this, effects, afterClosing, nok)

    function afterClosing(code: Code): State | undefined {
      if (isAsciiAlphanumeric(code) || code === LEFT_CURLY_BRACE) {
        return nok(code)
      }
      // enter math, enter and exit opening dollars, ...content, enter and exit closing dollars, exit math
      const opening = events[from + 1]![1]
      const isPadded = isWhitespace(events[from + 3]) || isWhitespace(events[events.length - 4])
      const isDisplay = opening.end.offset - opening.start.offset > 1
      const isWholeLine = isLineEndingOrEof(previous) && isLineEndingOrEof(code)
      return isPadded && !(isDisplay && isWholeLine) ? nok(code) : ok(code)
    }
  },
}

const mathFlow: Construct = {
  ...flowConstruct,
  tokenize(effects, ok, nok) {
    const { events, interrupt } = this
    const from = events.length
    return flowConstruct.tokenize.call(this, effects, afterBlock, nok)

    function afterBlock(code: Code): State | undefined {
      let fences = 0
      for (let i = from; i < events.length; i++) {
        const [kind, token] = events[i]!
        if (token.type === 'mathFlowFenceMeta') {
          return nok(code)
        }
        if (kind === 'exit' && token.type === 'mathFlowFence') {
          fences++
        }
      }
      // When checking if a paragraph is interrupted, only the opening fence is tokenized
      return interrupt || fences === 2 ? ok(code) : nok(code)
    }
  },
}

const likec4MathSyntax: MicromarkExtension = {
  text: {
    [DOLLAR]: mathText,
  },
  flow: {
    [DOLLAR]: mathFlow,
  },
}

function enterMath(this: CompileContext, token: Token): void {
  const source = this.sliceSerialize(token)
  this.enter({
    type: 'likec4Math',
    value: source.replace(/^\$+|\$+\s*$/g, '').trim(),
    display: source.startsWith('$$'),
  }, token)
}

function exitMath(this: CompileContext, token: Token): void {
  this.exit(token)
}

const likec4MathFromMarkdown: FromMarkdownExtension = {
  enter: {
    mathText: enterMath,
    mathFlow: enterMath,
  },
  exit: {
    mathText: exitMath,
    mathFlow: exitMath,
  },
}

/**
 * Remark plugin, parses formulas into {@link LikeC4MathNode}.
 */
export function remarkLikeC4Math(this: Processor): void {
  const data = this.data()
  const micromarkExtensions = data.micromarkExtensions ?? (data.micromarkExtensions = [])
  const fromMarkdownExtensions = data.fromMarkdownExtensions ?? (data.fromMarkdownExtensions = [])
  micromarkExtensions.push(likec4MathSyntax)
  fromMarkdownExtensions.push(likec4MathFromMarkdown)
}

/**
 * Renders a formula as its TeX source: `<code class="language-math math-inline">E = mc^2</code>`
 * (`math-display` for display formulas), the same classes as `remark-math`.
 * Rendering it is up to the consumer, so that the TeX renderer is loaded only when needed.
 */
export function mathToHast(state: ToHastState, node: LikeC4MathNode): Element {
  const result: Element = {
    type: 'element',
    tagName: 'code',
    properties: { className: ['language-math', node.display ? 'math-display' : 'math-inline'] },
    children: [{ type: 'text', value: node.value }],
  }
  state.patch(node, result)
  return state.applyData(node, result)
}
