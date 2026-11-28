// Builds the tree of steps from steps and structural frontmatter keys (control flow)

import type { AltBranchKey, OpenerKey, TrySectionKey } from './keys'
import type { MarkdownViewDiagnostic, TextRange } from './types'
import * as c4 from '@likec4/core'

type BlockKind = 'par' | 'opt' | 'loop' | 'break'

interface StepList {
  steps: c4.Step.Any[]
  /**
   * Path of the container, steps are at `${path}/steps@N`
   */
  path: string
  /**
   * True if something was added (even if it was dropped later because of an error),
   * used to avoid cascading "empty block" errors
   */
  hadContent: boolean
}

interface Section extends StepList {
  title: string | undefined
  /**
   * Range of the key that opened the section
   */
  keyRange: TextRange
  key: string
}

interface RootFrame extends StepList {
  type: 'root'
}

interface BlockFrame extends Section {
  type: BlockKind
  /**
   * Block is dropped on close (error reported)
   */
  invalid: boolean
}

interface AltFrame {
  type: 'alt'
  key: string
  keyRange: TextRange
  title: string | undefined
  path: string
  branches: c4.Step.AltBranch[]
  current: (Section & { kind: AltBranchKey }) | null
  /**
   * True if a branch was opened (even if dropped later because of an error)
   */
  hadBranches: boolean
  invalid: boolean
}

interface TryFrame {
  type: 'try'
  key: string
  keyRange: TextRange
  path: string
  sections: Partial<Record<'try' | TrySectionKey, Section>>
  current: 'try' | TrySectionKey
  invalid: boolean
}

type Frame = RootFrame | BlockFrame | AltFrame | TryFrame

function normalizeOpener(key: OpenerKey): BlockKind | 'alt' | 'try' {
  return key === 'parallel' ? 'par' : key
}

/**
 * Builds the step tree.
 * Steps and structural keys must be fed in document order, then `finish` is called.
 */
export class StructureBuilder {
  private readonly root: RootFrame = { type: 'root', steps: [], path: '', hadContent: false }
  private readonly stack: Frame[] = [this.root]
  /**
   * Paths of placed steps, to drop them if their block is dropped
   */
  private readonly placed = new Set<string>()

  constructor(private readonly diagnostics: MarkdownViewDiagnostic[]) {}

  private get top(): Frame {
    return this.stack[this.stack.length - 1]!
  }

  private error(range: TextRange, message: string, code: string): void {
    this.diagnostics.push({ range, severity: 'error', message, code })
  }

  /**
   * List the next step or block goes to, null if steps are not allowed here (directly inside `alt`)
   */
  private currentList(): StepList | null {
    const top = this.top
    switch (top.type) {
      case 'root':
      case 'par':
      case 'opt':
      case 'loop':
      case 'break':
        return top
      case 'alt':
        return top.current
      case 'try':
        return top.sections[top.current] ?? null
    }
  }

  private isInvalidContext(): boolean {
    return this.stack.some(frame => frame.type !== 'root' && frame.invalid)
  }

  /**
   * Adds a step, returns its astPath, or null if the step is not placed (error reported)
   */
  addStep(build: (astPath: string) => c4.Step, headingRange: TextRange): string | null {
    const list = this.currentList()
    if (!list) {
      this.error(
        headingRange,
        'Steps directly inside "alt" are not allowed, open a branch first ("when", "if" or "else")',
        'step-outside-branch',
      )
      return null
    }
    const astPath = `${list.path}/steps@${list.steps.length}`
    list.steps.push(build(astPath))
    list.hadContent = true
    if (!this.isInvalidContext()) {
      this.placed.add(astPath)
    }
    return astPath
  }

  /**
   * Processes a structural key in written order
   */
  open(key: OpenerKey, title: string | undefined, keyRange: TextRange): void {
    const kind = normalizeOpener(key)
    const top = this.top
    const list = this.currentList()
    let invalid = false
    if (kind === 'par' && top.type === 'par') {
      this.error(keyRange, 'Nested parallel blocks are not allowed', 'nested-parallel')
      invalid = true
    }
    if (!list) {
      this.error(
        keyRange,
        `"${key}" can not be used as an alternative branch, only "when", "if" or "else" are allowed`,
        'branch-outside-block',
      )
      invalid = true
    }
    // Reserve the index in the parent list (block is added on close, if not empty)
    const path = list ? `${list.path}/steps@${list.steps.length}` : `${top.path}/__invalid__`
    switch (kind) {
      case 'alt': {
        this.stack.push({
          type: 'alt',
          key,
          keyRange,
          title,
          path,
          branches: [],
          current: null,
          hadBranches: false,
          invalid,
        })
        break
      }
      case 'try': {
        this.stack.push({
          type: 'try',
          key,
          keyRange,
          path,
          sections: {
            try: { key, keyRange, title, steps: [], path: `${path}/try`, hadContent: false },
          },
          current: 'try',
          invalid,
        })
        break
      }
      default: {
        this.stack.push({ type: kind, key, keyRange, title, steps: [], path, hadContent: false, invalid })
      }
    }
  }

  branch(key: AltBranchKey, title: string | undefined, keyRange: TextRange): void {
    const top = this.top
    if (top.type !== 'alt') {
      this.error(keyRange, `"${key}" alternative branch must be directly inside "alt"`, 'branch-outside-block')
      return
    }
    this.closeAltBranch(top)
    top.hadBranches = true
    top.current = {
      kind: key,
      key,
      keyRange,
      title,
      steps: [],
      path: `${top.path}/branches@${top.branches.length}`,
      hadContent: false,
    }
  }

  trySection(key: TrySectionKey, title: string | undefined, keyRange: TextRange): void {
    const top = this.top
    if (top.type !== 'try') {
      this.error(keyRange, `"${key}" must be directly inside "try"`, 'branch-outside-block')
      return
    }
    const order = ['try', 'catch', 'finally'] as const
    if (top.sections[key] || order.indexOf(top.current) > order.indexOf(key)) {
      this.error(
        keyRange,
        key === 'catch'
          ? '"catch" must follow "try", only once'
          : '"finally" must be the last section of "try", only once',
        'branch-outside-block',
      )
      return
    }
    this.closeTrySection(top)
    top.sections[key] = { key, keyRange, title, steps: [], path: `${top.path}/${key}`, hadContent: false }
    top.current = key
  }

  /**
   * Closes blocks innermost-first
   */
  end(names: Array<{ name: string; range: TextRange }>, endRange: TextRange): void {
    if (names.length === 0) {
      this.error(endRange, 'Expected the name of the block to close, e.g. "end: alt"', 'end-mismatch')
      return
    }
    for (const { name, range } of names) {
      const top = this.top
      if (top.type === 'root') {
        this.error(range, `There is no open block to close`, 'nothing-to-close')
        return
      }
      const matches = name === top.type || (name === 'parallel' && top.type === 'par')
      if (!matches) {
        this.error(
          range,
          `Can't close "${name}", the innermost open block is "${top.key}" (blocks are closed innermost-first)`,
          'end-mismatch',
        )
        return
      }
      this.closeTop()
    }
  }

  /**
   * Closes unclosed blocks (with errors) and returns the steps
   */
  finish(): { steps: c4.Step.Any[]; placed: ReadonlySet<string> } {
    while (this.stack.length > 1) {
      const top = this.top as Exclude<Frame, RootFrame>
      const name = top.type
      this.error(top.keyRange, `Block "${top.key}" is not closed, add "end: ${name}"`, 'unclosed-block')
      this.closeTop()
    }
    return { steps: this.root.steps, placed: this.placed }
  }

  private closeAltBranch(alt: AltFrame): void {
    const branch = alt.current
    alt.current = null
    if (!branch) {
      return
    }
    if (c4.isNonEmptyArray(branch.steps)) {
      alt.branches.push(c4.exact({
        [c4._type]: branch.kind,
        title: branch.title,
        steps: branch.steps,
      }))
    } else if (!branch.hadContent) {
      this.error(branch.keyRange, `Branch "${branch.key}" is empty`, 'empty-block')
    }
  }

  private closeTrySection(frame: TryFrame): void {
    const section = frame.sections[frame.current]
    if (section && !section.hadContent && section.steps.length === 0) {
      this.error(section.keyRange, `"${section.key}" is empty`, 'empty-block')
    }
  }

  private closeTop(): void {
    const frame = this.stack.pop()
    if (!frame || frame.type === 'root') {
      return
    }
    const parent = this.currentList()
    let block: c4.Step.Any | null = null
    switch (frame.type) {
      case 'alt': {
        this.closeAltBranch(frame)
        if (!frame.hadBranches) {
          this.error(
            frame.keyRange,
            `"alt" must have at least one branch ("when", "if" or "else")`,
            'alt-without-branches',
          )
        }
        if (c4.isNonEmptyArray(frame.branches)) {
          block = c4.exact({
            [c4._type]: 'alt',
            title: frame.title,
            branches: frame.branches,
          })
        }
        break
      }
      case 'try': {
        this.closeTrySection(frame)
        const toSection = (section: Section | undefined): c4.Step.Try['try'] | undefined => {
          if (section && c4.isNonEmptyArray(section.steps)) {
            return {
              ...(section.title !== undefined && { title: section.title }),
              steps: section.steps,
            }
          }
          return undefined
        }
        const trySection = toSection(frame.sections.try)
        if (trySection) {
          const catchSection = toSection(frame.sections.catch)
          const finallySection = toSection(frame.sections.finally)
          block = {
            [c4._type]: 'try',
            try: trySection,
            ...(catchSection && { catch: catchSection }),
            ...(finallySection && { finally: finallySection }),
          }
        }
        break
      }
      default: {
        if (c4.isNonEmptyArray(frame.steps)) {
          block = c4.exact({
            [c4._type]: frame.type,
            title: frame.title,
            steps: frame.steps,
          })
        } else if (!frame.hadContent) {
          this.error(frame.keyRange, `Block "${frame.key}" is empty`, 'empty-block')
        }
      }
    }
    if (parent) {
      parent.hadContent = true
    }
    if (frame.invalid || !parent || !block) {
      this.unplace(frame.path)
      return
    }
    parent.steps.push(block)
  }

  private unplace(path: string): void {
    const prefix = path + '/'
    for (const p of this.placed) {
      if (p.startsWith(prefix)) {
        this.placed.delete(p)
      }
    }
  }
}
