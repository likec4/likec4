import type { ZExpression, ZWhereOperator } from '../schemas/expression'
import type { ViewRuleGroupOutput } from '../schemas/views'
import {
  hasProp,
  invariant,
  nonexhaustive,
} from '@likec4/core'
import { CompositeGeneratorNode } from 'langium/generate'
import { hasAtLeast, values } from 'remeda'
import { NL } from '../../newline'
import { schemas } from '../schemas'
import {
  type Op,
  body,
  executeOnCtx,
  foreach,
  foreachNewLine,
  guard,
  indent,
  inlineText,
  lazy,
  lines,
  merge,
  operation,
  print,
  printProperty,
  property,
  select,
  separateComma,
  space,
  spaceBetween,
  text,
  zodOp,
} from './base'
import { expression } from './expressions'
import {
  colorProperty,
  descriptionProperty,
  linksProperty,
  notationProperty,
  notesProperty,
  styleProperties,
  tagsProperty,
  technologyProperty,
} from './properties'

const viewTitleProperty = <A extends { title?: string | null | undefined }>(): Op<A> =>
  property(
    'title',
    spaceBetween(
      print('title'),
      inlineText(),
    ),
  )

const viewPredicateOp = <E extends ZExpression.Out[]>(type: 'include' | 'exclude'): Op<E> => {
  return operation<E>('viewPredicateOp', ({ ctx, out }) => {
    const exprs = ctx

    if (!hasAtLeast(exprs, 1)) {
      return
    }

    const isMultiple = hasAtLeast(exprs, 2)

    const exprOp = foreach<E>(
      // print(v => 'custom' in v ? v.custom : v.fqn),
      expression(),
      separateComma(isMultiple),
    )

    executeOnCtx<E>(
      { ctx, out },
      merge(
        print(type),
        ...(isMultiple ? [indent(exprOp)] : [space(), exprOp]),
      ),
    )
  })
}

export const viewRuleInclude = zodOp(schemas.views.viewRuleInclude)(
  property('include', viewPredicateOp('include')),
)
export const viewRuleExclude = zodOp(schemas.views.viewRuleExclude)(
  property('exclude', viewPredicateOp('exclude')),
)

export const viewRulePredicate = zodOp(schemas.views.viewRulePredicate)(({ ctx, exec }) => {
  let exprs
  let type
  if ('include' in ctx) {
    exprs = ctx.include
    type = 'include' as const
  } else if ('exclude' in ctx) {
    exprs = ctx.exclude
    type = 'exclude' as const
  }

  invariant(exprs && type, 'Invalid view rule predicate')

  return exec(exprs, viewPredicateOp(type))
})

export const viewRuleStyle = zodOp(schemas.views.viewRuleStyle)(
  spaceBetween(
    print('style'),
    property(
      'targets',
      foreach(
        expression(),
        separateComma(),
      ),
    ),
    body(
      notationProperty(),
      property('style', styleProperties.noparse()),
    ),
  ),
)
const relationshipStyleTargets = (where: ZWhereOperator.Out): string => {
  switch (true) {
    case 'or' in where:
      return where.or.map(relationshipStyleTargets).join(', ')
    case 'tag' in where:
      return 'eq' in where.tag ? `relationship.tag = #${where.tag.eq}` : `relationship.tag != #${where.tag.neq}`
    case 'kind' in where:
      return 'eq' in where.kind ? `relationship.kind = ${where.kind.eq}` : `relationship.kind != ${where.kind.neq}`
    default:
      throw new Error('Relationship style supports only tag and kind targets')
  }
}

export const viewRuleRelationshipStyle = zodOp(schemas.views.viewRuleRelationshipStyle)(
  property(
    'relationshipStyle',
    spaceBetween(
      print('style'),
      print(v => relationshipStyleTargets(v.where)),
      body(
        colorProperty(),
        property('line'),
        property('head'),
        property('tail'),
      ),
    ),
  ),
)

export const viewRuleGroup = zodOp(schemas.views.viewRuleGroup)(
  spaceBetween(
    print('group'),
    property('title', inlineText()),
    body(
      lines(
        colorProperty(),
        property('border', spaceBetween(print('border'), print())),
        property('opacity', spaceBetween(print('opacity'), print(v => `${v}%`))),
        property('multiple'),
        property('size'),
        property('padding'),
        property('textSize'),
        property(
          'groupRules',
          foreachNewLine(lazy(() => elementViewRule.noparse<ViewRuleGroupOutput['groupRules'][number]>())),
        ),
      ),
    ),
  ),
)
export const viewRuleGlobalStyle = zodOp(schemas.views.viewRuleGlobalStyle)(({ ctx: _ctx, exec: _exec }) => {
  throw new Error('not implemented')
})
export const viewRuleGlobalPredicate = zodOp(schemas.views.viewRuleGlobalPredicate)(({ ctx: _ctx, exec: _exec }) => {
  throw new Error('not implemented')
})

export const viewRuleAutoLayout = zodOp(schemas.views.viewRuleAutoLayout)(
  spaceBetween(
    print('autoLayout'),
    printProperty('direction'),
    select(
      // compoundSep is the third number, so a rankSep or nodeSep that is not set is written as 0
      // before it. The parser and compute read a 0 spacing as not set, so the rule parses back the same.
      rule => hasProp(rule, 'compoundSep') ? { ...rule, rankSep: rule.rankSep ?? 0, nodeSep: rule.nodeSep ?? 0 } : rule,
      guard(
        hasProp('rankSep'),
        spaceBetween(
          printProperty('rankSep'),
          guard(
            hasProp('nodeSep'),
            spaceBetween(
              printProperty('nodeSep'),
              printProperty('compoundSep'),
            ),
          ),
        ),
      ),
    ),
  ),
)

export const deploymentViewRuleIncludeAncestors = zodOp(schemas.views.deploymentViewRuleIncludeAncestors)(
  spaceBetween(
    print('includeAncestors'),
    printProperty('includeAncestors'),
  ),
)

export const viewRuleRank = zodOp(schemas.views.viewRuleRank)(
  spaceBetween(
    print('rank'),
    property('rank', print()),
    body(
      property(
        'targets',
        foreach(
          expression(),
          separateComma(),
        ),
      ),
    ),
  ),
)

export const elementViewRule = zodOp(schemas.views.elementViewRule)(
  ({ ctx, exec }) => {
    if ('include' in ctx) {
      return exec(ctx.include, viewPredicateOp('include'))
    }
    if ('exclude' in ctx) {
      return exec(ctx.exclude, viewPredicateOp('exclude'))
    }
    if ('groupRules' in ctx) {
      return exec(ctx, viewRuleGroup.noparse())
    }
    if ('rank' in ctx) {
      return exec(ctx, viewRuleRank.noparse())
    }
    if ('direction' in ctx) {
      return exec(ctx, viewRuleAutoLayout.noparse())
    }
    if ('styleId' in ctx) {
      return exec(ctx, viewRuleGlobalStyle.noparse())
    }
    if ('predicateId' in ctx) {
      return exec(ctx, viewRuleGlobalPredicate.noparse())
    }
    if ('targets' in ctx && 'style' in ctx) {
      return exec(ctx, viewRuleStyle.noparse())
    }
    if ('relationshipStyle' in ctx) {
      return exec(ctx, viewRuleRelationshipStyle.noparse())
    }
    nonexhaustive(ctx)
  },
)

export const elementView = zodOp(schemas.views.elementView.partial({ _type: true }))(
  spaceBetween(
    print('view'),
    print(v => v.id),
    property(
      'viewOf',
      spaceBetween(
        print('of'),
        print(),
      ),
    ),
    body(
      lines(2)(
        // Properties on each line
        lines(
          tagsProperty(),
          viewTitleProperty(),
          property('order'),
          property('routing'),
          descriptionProperty(),
          linksProperty(),
        ),
        property(
          'rules',
          foreachNewLine(
            elementViewRule.noparse(),
          ),
        ),
      ),
    ),
  ),
)

// --- Deployment View ---

export const deploymentViewRule = zodOp(schemas.views.deploymentViewRule)(
  ({ ctx, exec }) => {
    if ('include' in ctx) {
      return exec(ctx.include, viewPredicateOp('include'))
    }
    if ('exclude' in ctx) {
      return exec(ctx.exclude, viewPredicateOp('exclude'))
    }
    if ('includeAncestors' in ctx) {
      return exec(ctx, deploymentViewRuleIncludeAncestors.noparse())
    }
    if ('rank' in ctx) {
      return exec(ctx, viewRuleRank.noparse())
    }
    if ('groupRules' in ctx) {
      return exec(ctx, viewRuleGroup.noparse())
    }
    if ('direction' in ctx) {
      return exec(ctx, viewRuleAutoLayout.noparse())
    }
    if ('styleId' in ctx) {
      return exec(ctx, viewRuleGlobalStyle.noparse())
    }
    if ('predicateId' in ctx) {
      return exec(ctx, viewRuleGlobalPredicate.noparse())
    }
    if ('targets' in ctx && 'style' in ctx) {
      return exec(ctx, viewRuleStyle.noparse())
    }
    nonexhaustive(ctx)
  },
)

export const deploymentView = zodOp(schemas.views.deploymentView.partial({ _type: true }))(
  spaceBetween(
    print('deployment view'),
    print(v => v.id),
    body(
      lines(2)(
        // Properties on each line
        lines(
          tagsProperty(),
          viewTitleProperty(),
          property('order'),
          property('routing'),
          descriptionProperty(),
          linksProperty(),
        ),
        property(
          'rules',
          foreachNewLine(
            deploymentViewRule.noparse(),
          ),
        ),
      ),
    ),
  ),
)

// --- Dynamic View ---

type StepData = schemas.views.dynamicStep.Data

const forwardArrow = ({ kind }: StepData): string => kind ? `-[${kind}]->` : '->'

const stepProperties = (): Op<StepData> =>
  spaceBetween(
    property('title', text()),
    body(
      lines(
        technologyProperty(),
        descriptionProperty(),
        notesProperty(),
        property('navigateTo'),
        notationProperty(),
        colorProperty(),
        property('line'),
        property('head'),
        property('tail'),
      ),
    ),
  )

// `a <- b` is parsed as a backward step from b to a, so it is printed starting from its target
const stepEndpoints = (step: StepData): string =>
  step.isBackward ? `${step.target} <- ${step.source}` : `${step.source} ${forwardArrow(step)} ${step.target}`

const stepSingle = zodOp(schemas.views.dynamicStep)(
  spaceBetween(
    print(stepEndpoints),
    stepProperties(),
  ),
)

// The grammar has no `<-` inside a chain, the parser finds backward steps by their endpoints
const stepInSeries = zodOp(schemas.views.dynamicStep)(
  spaceBetween(
    print(forwardArrow),
    printProperty('target'),
    stepProperties(),
  ),
)

const bodyWithSteps = <A extends { steps: Array<schemas.views.dynamicViewStep.Data> }>(): Op<A> =>
  property(
    'steps',
    body(
      foreachNewLine(
        lazy(() => stepAny.noparse()),
      ),
    ),
  )

const stepBlock = zodOp(schemas.views.dynamicStepBlock)(
  spaceBetween(
    printProperty('_type'),
    property('title', text()),
    bodyWithSteps(),
  ),
)

const stepSeries = zodOp(schemas.views.dynamicStepSeries)(
  merge(
    select(
      v => v.steps[0]!,
      printProperty('source'),
    ),
    indent(
      property(
        'steps',
        foreachNewLine(
          stepInSeries.noparse(),
        ),
      ),
    ),
  ),
)

const stepTry = zodOp(schemas.views.dynamicStepTry)(
  spaceBetween(
    select(
      v => v.try,
      spaceBetween(
        print('try'),
        property('title', text()),
        bodyWithSteps(),
      ),
    ),
    select(
      v => v.catch,
      spaceBetween(
        print('catch'),
        property('title', text()),
        bodyWithSteps(),
      ),
    ),
    select(
      v => v.finally,
      spaceBetween(
        print('finally'),
        property('title', text()),
        bodyWithSteps(),
      ),
    ),
  ),
)

const stepAltBranch = zodOp(schemas.views.dynamicStepAltBranch)(
  spaceBetween(
    printProperty('_type'),
    property('title', text()),
    bodyWithSteps(),
  ),
)

const stepAlt = zodOp(schemas.views.dynamicStepAlt)(
  spaceBetween(
    print('alt'),
    property('title', text()),
    body(
      property(
        'branches',
        foreachNewLine(
          stepAltBranch.noparse(),
        ),
      ),
    ),
  ),
)

const stepSubflow = zodOp(schemas.views.dynamicViewSubflow)(({ ctx, exec }) => {
  switch (ctx._type) {
    case 'alt':
      return exec(ctx, stepAlt.noparse())
    case 'series':
      return exec(ctx, stepSeries.noparse())
    case 'try':
      return exec(ctx, stepTry.noparse())
    case 'par':
    case 'parallel':
    case 'loop':
    case 'opt':
    case 'break':
      return exec(ctx, stepBlock.noparse())
    default:
      nonexhaustive(ctx)
  }
})
export const stepAny = zodOp(schemas.views.dynamicViewStep)(({ ctx, exec }) => {
  if ('source' in ctx && 'target' in ctx) {
    return exec(ctx, stepSingle.noparse())
  }
  invariant(ctx._type, 'Step must have a type')
  return exec(ctx, stepSubflow.noparse())
})

/**
 * Dynamic view step operator that handles all step types
 * Includes single steps (source -> target) and compound steps (alt, series, try, par, loop, opt, break)
 *
 * @example
 * ```likec4

 * ```
 */
export const step = Object.assign(
  stepSingle,
  {
    subflow: stepSubflow,
    block: stepBlock,
    alt: stepAlt,
    series: stepSeries,
    try: stepTry,
    any: stepAny,
  } as const,
)

export const dynamicViewRule = zodOp(schemas.views.dynamicViewRule)(
  ({ ctx, exec }) => {
    if ('include' in ctx) {
      return exec(ctx.include, viewPredicateOp('include'))
    }
    if ('predicateId' in ctx) {
      return exec(ctx, viewRuleGlobalPredicate.noparse())
    }
    if ('targets' in ctx && 'style' in ctx) {
      return exec(ctx, viewRuleStyle.noparse())
    }
    if ('styleId' in ctx) {
      return exec(ctx, viewRuleGlobalStyle.noparse())
    }
    if ('direction' in ctx) {
      return exec(ctx, viewRuleAutoLayout.noparse())
    }
    nonexhaustive(ctx)
  },
)

export const dynamicView = zodOp(schemas.views.dynamicView.partial({ _type: true }))(
  spaceBetween(
    print('dynamic view'),
    print(v => v.id),
    body(
      lines(2)(
        lines(
          tagsProperty(),
          viewTitleProperty(),
          property('order'),
          property('routing'),
          descriptionProperty(),
          linksProperty(),
          property('variant'),
        ),
        property(
          'steps',
          foreachNewLine(
            step.any.noparse(),
          ),
        ),
        property(
          'rules',
          foreachNewLine(
            dynamicViewRule.noparse(),
          ),
        ),
      ),
    ),
  ),
)

// --- Parsed View ---
export const anyView = zodOp(schemas.views.anyView)(({ ctx, exec }) => {
  if ('_type' in ctx) {
    if (ctx._type == 'element') {
      return exec(ctx, elementView.noparse())
    }
    if (ctx._type === 'deployment') {
      return exec(ctx, deploymentView.noparse())
    }
    if (ctx._type === 'dynamic') {
      return exec(ctx, dynamicView.noparse())
    }
  }
  nonexhaustive(ctx)
})

export const views = zodOp(schemas.views.views)(
  body('views')(
    select(
      ctx => values(ctx),
      foreach(
        anyView.noparse(),
        {
          // Extra line between
          separator: new CompositeGeneratorNode().appendNewLine().appendNewLine(),
          // Add empty line before first view (if not the last one)
          prefix: (_, index, isLast) => index === 0 && !isLast ? NL : undefined,
        },
      ),
    ),
  ),
)
