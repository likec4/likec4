// Semantic validation of a parsed `*.c4.md` document against the model, see ./SPEC.md

import type * as c4 from '@likec4/core'
import type {
  MarkdownRefOccurrence,
  MarkdownViewDiagnostic,
  MarkdownViewDocument,
  MarkdownViewResolver,
  TextRange,
} from './types'
import { stepGuards } from '@likec4/core/types'
import { getDocumentExtras } from './parse'

/**
 * All leaf steps of the view (blocks are traversed)
 */
export function collectSteps(steps: readonly c4.Step.Any[]): c4.Step[] {
  const result: c4.Step[] = []
  const visit = (step: c4.Step.Any) => {
    switch (true) {
      case stepGuards.isStep(step): {
        result.push(step)
        return
      }
      case stepGuards.isAlt(step): {
        step.branches.forEach(b => b.steps.forEach(visit))
        return
      }
      case stepGuards.isTry(step): {
        step.try.steps.forEach(visit)
        step.catch?.steps.forEach(visit)
        step.finally?.steps.forEach(visit)
        return
      }
      case stepGuards.isSeries(step):
      case stepGuards.isParallel(step):
      case stepGuards.isOpt(step):
      case stepGuards.isLoop(step):
      case stepGuards.isBreak(step): {
        step.steps.forEach(visit)
        return
      }
    }
  }
  steps.forEach(visit)
  return result
}

/**
 * True for `navigateTo` in step properties (YAML value, so the range has no brackets)
 */
function isNavigateTo(ref: MarkdownRefOccurrence): boolean {
  return ref.kind === 'view'
    && ref.context === 'step-props'
    && ref.range.start === ref.fullRange.start
    && ref.range.end === ref.fullRange.end
}

/**
 * Semantic validation against the model.
 * Returns only semantic diagnostics (syntax ones are in `doc.diagnostics`).
 */
export function validateMarkdownView(
  doc: MarkdownViewDocument,
  resolver: MarkdownViewResolver,
): MarkdownViewDiagnostic[] {
  const diagnostics: MarkdownViewDiagnostic[] = []
  const error = (range: TextRange, message: string, code: string) =>
    diagnostics.push({ range, severity: 'error', message, code })
  const warning = (range: TextRange, message: string, code: string) =>
    diagnostics.push({ range, severity: 'warning', message, code })

  const ownId = doc.view?.id
  const viewType = (id: string) => (id === ownId ? 'dynamic' : resolver.viewType(id))

  // View id conflict (resolver does not see this document's view)
  if (doc.view && resolver.viewType(doc.view.id) !== null) {
    error(doc.idRange, `Duplicate view id "${doc.view.id}"`, 'view-id-conflict')
  }

  // Refs
  for (const ref of doc.refs) {
    validateRef(ref)
  }

  function validateRef(ref: MarkdownRefOccurrence): void {
    switch (true) {
      case ref.context === 'step-source' || ref.context === 'step-target': {
        if (!resolver.hasElement(ref.target)) {
          error(ref.range, `Element '${ref.target}' not found`, 'unknown-element')
        }
        return
      }
      // navigateTo
      case isNavigateTo(ref): {
        const type = viewType(ref.target)
        if (type === null) {
          error(ref.range, `View '${ref.target}' not found`, 'invalid-navigate-to')
        } else if (type !== 'dynamic') {
          error(
            ref.range,
            `navigateTo must reference a dynamic view, '${ref.target}' is ${type} view`,
            'invalid-navigate-to',
          )
        }
        return
      }
      case ref.kind === 'view': {
        if (viewType(ref.target) === null) {
          warning(ref.range, `View '${ref.target}' not found`, 'unresolved-ref')
        }
        return
      }
      default: {
        if (!resolver.hasElement(ref.target)) {
          warning(ref.range, `Element '${ref.target}' not found`, 'unresolved-ref')
        }
      }
    }
  }

  // Steps
  if (!doc.view) {
    return diagnostics
  }
  const locations = new Map(doc.steps.map(location => [location.astPath, location]))
  const propRanges = getDocumentExtras(doc)?.stepProps
  for (const step of collectSteps(doc.view.steps)) {
    const location = locations.get(step.astPath)
    if (!location) {
      continue
    }
    const { source, target } = step
    if (
      source !== target
      && resolver.hasElement(source)
      && resolver.hasElement(target)
      && (resolver.isAncestor(source, target) || resolver.isAncestor(target, source))
    ) {
      error(location.headingRange, 'Invalid parent-child relationship', 'invalid-parent-child')
    }
    const ranges = propRanges?.get(step.astPath)
    if (step.kind && !resolver.hasRelationshipKind(step.kind)) {
      error(ranges?.kind ?? location.headingRange, `Unknown relationship kind '${step.kind}'`, 'unknown-kind')
    }
    if (step.color && !resolver.hasColor(step.color)) {
      error(ranges?.color ?? location.headingRange, `Unknown color '${step.color}'`, 'unknown-color')
    }
  }

  return diagnostics
}
