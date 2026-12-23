import { type PredicateSelector, nonexhaustive } from '@likec4/core'
import { joinToNode } from 'langium/generate'
import { map } from 'remeda'
import * as schemas from '../schemas/expression'
import {
  type Output,
  body,
  executeOnFresh,
  fresh,
  indent,
  lazy,
  merge,
  print,
  property,
  space,
  spaceBetween,
  withctx,
  zodOp,
} from './base'
import {
  descriptionProperty,
  markdownProperty,
  notationProperty,
  notesProperty,
  styleProperties,
  technologyProperty,
  titleProperty,
} from './properties'

function appendSelector(out: Output, selector: PredicateSelector | undefined) {
  if (selector) {
    switch (selector) {
      case 'children':
        out.append('.*')
        break
      case 'descendants':
        out.append('.**')
        break
      case 'expanded':
        out.append('._')
        break
      default:
        nonexhaustive(selector)
    }
  }
  return out
}

export const whereTagEqual = zodOp(schemas.whereTag)(function whereTagEqualOp({ ctx: { tag }, out }) {
  if ('eq' in tag) {
    return out.appendTemplate`tag is #${tag.eq}`
  }
  if ('neq' in tag) {
    return out.appendTemplate`tag is not #${tag.neq}`
  }
  nonexhaustive(tag)
})

export const whereKindEqual = zodOp(schemas.whereKind)(function whereKindEqualOp({ ctx: { kind }, out }) {
  if ('eq' in kind) {
    return out.appendTemplate`kind is ${kind.eq}`
  }
  if ('neq' in kind) {
    return out.appendTemplate`kind is not ${kind.neq}`
  }
  nonexhaustive(kind)
})

function quoteMetadataValue(v: string): string {
  if (v === 'true' || v === 'false') {
    return v
  }
  // the parser reads `\"` and `\\` back as escapes
  return `"${v.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`
}

export const whereMetadataEqual = zodOp(schemas.whereMetadata)(
  function whereMetadataEqualOp({ ctx: { metadata }, out }) {
    const { key, value } = metadata
    if (value === undefined) {
      return out.appendTemplate`metadata.${key}`
    }
    if ('eq' in value) {
      return out.append(`metadata.${key} is ${quoteMetadataValue(value.eq)}`)
    }
    if ('neq' in value) {
      return out.append(`metadata.${key} is not ${quoteMetadataValue(value.neq)}`)
    }
    nonexhaustive(value)
  },
)

export const whereNot = zodOp(schemas.whereNot)(
  property(
    'not',
    spaceBetween(
      print('not ('),
      lazy(() => whereOperator.noparse()),
      print(')'),
    ),
  ),
)

export const whereParticipant = zodOp(schemas.whereParticipant)(
  function whereParticipantOp({ ctx: { participant, operator }, out }) {
    out.append(participant, '.')
    if ('tag' in operator) {
      whereTagEqual()({ ctx: operator, out })
      return
    }
    if ('kind' in operator) {
      whereKindEqual()({ ctx: operator, out })
      return
    }
    if ('metadata' in operator) {
      whereMetadataEqual()({ ctx: operator, out })
      return
    }
    nonexhaustive(operator)
  },
)

export const whereAnd = zodOp(schemas.whereAnd)(function whereAndOp({ ctx: { and }, out }) {
  const operands = map(and, operand => {
    let { out } = executeOnFresh(operand, whereOperator.noparse())
    const wrapWithBraces = 'or' in operand
    if (wrapWithBraces) {
      out = fresh().out.append('(', ...out.contents, ')')
    }
    return out
  })
  return out.append(
    joinToNode(operands, {
      appendNewLineIfNotEmpty: true,
      skipNewLineAfterLastItem: true,
      prefix(_element, index) {
        return index > 0 ? 'and ' : undefined
      },
    }),
  )
})

export const whereOr = zodOp(schemas.whereOr)(({ ctx: { or }, out }) => {
  const operands = map(or, operand => {
    let { out } = executeOnFresh(operand, whereOperator.noparse())
    const wrapWithBraces = 'and' in operand
    if (wrapWithBraces) {
      out = fresh().out.append('(', ...out.contents, ')')
    }
    return out
  })
  return out.append(
    joinToNode(operands, {
      appendNewLineIfNotEmpty: true,
      skipNewLineAfterLastItem: true,
      prefix(_element, index) {
        return index > 0 ? 'or ' : undefined
      },
    }),
  )
})

export const whereOperator = zodOp(schemas.whereOperator)(({ ctx, exec }) => {
  if ('and' in ctx) {
    return exec(ctx, whereAnd.noparse())
  }
  if ('or' in ctx) {
    return exec(ctx, whereOr.noparse())
  }
  if ('not' in ctx) {
    return exec(ctx, whereNot.noparse())
  }
  if ('tag' in ctx) {
    return exec(ctx, whereTagEqual.noparse())
  }
  if ('kind' in ctx) {
    return exec(ctx, whereKindEqual.noparse())
  }
  if ('metadata' in ctx) {
    return exec(ctx, whereMetadataEqual.noparse())
  }
  if ('participant' in ctx) {
    return exec(ctx, whereParticipant.noparse())
  }
  nonexhaustive(ctx)
})

export const fqnRef = zodOp(schemas.fqnRef)(({ ctx, out }) => {
  if ('model' in ctx) {
    out.append(ctx.model)
  } else {
    out.append(ctx.deployment)
    if (ctx.element) {
      out.append('.', ctx.element)
    }
  }
  return out
})

export const fqnExpr = zodOp(schemas.fqnExpr)(({ ctx, out, exec }) => {
  if ('wildcard' in ctx) {
    return out.append('*')
  }
  if ('elementKind' in ctx) {
    return out
      .append('element.kind')
      .append(ctx.isEqual ? ' = ' : ' != ')
      .append(ctx.elementKind)
  }
  if ('elementTag' in ctx) {
    return out
      .append('element.tag')
      .append(ctx.isEqual ? ' = ' : ' != ')
      .append(`#${ctx.elementTag}`)
  }
  if ('ref' in ctx) {
    exec(ctx.ref, fqnRef())
    appendSelector(out, ctx.selector)
    return out
  }
  nonexhaustive(ctx)
})

export const fqnExprCustom = zodOp(schemas.fqnExprCustom)(({ ctx: { custom }, exec }) => {
  exec(
    custom.expr,
    fqnExprOrWhere(),
  )
  const customOp = withctx<typeof custom>()(
    body('with')(
      titleProperty(),
      descriptionProperty(),
      technologyProperty(),
      notationProperty(),
      notesProperty(),
      property('navigateTo'),
      styleProperties(),
    ),
  )
  if ('where' in custom.expr) {
    return exec(
      custom,
      indent(
        customOp,
      ),
    )
  }
  return exec(
    custom,
    space(),
    customOp,
  )
})

export const fqnExprOrWhere = zodOp(schemas.fqnExprOrWhere)(({ ctx, exec }) => {
  if ('where' in ctx) {
    exec(ctx.where.expr, fqnExpr.noparse())
    exec(
      ctx.where.condition,
      indent(
        print('where'),
        indent(
          whereOperator.noparse(),
        ),
      ),
    )
    return
  }
  exec(ctx, fqnExpr.noparse())
})

export const fqnExprAny = zodOp(schemas.fqnExprAny)(({ ctx, exec }) => {
  if ('custom' in ctx) {
    return exec(ctx, fqnExprCustom.noparse())
  }
  return exec(ctx, fqnExprOrWhere.noparse())
})

// ──────────────────────────────────────────────
// RelationExpr operators (expression.ts types)
// ──────────────────────────────────────────────

export const directRelationExpr = zodOp(schemas.directRelationExpr)(
  merge(
    property(
      'source',
      fqnExpr.noparse(),
    ),
    print(v => v.isBidirectional ? ' <-> ' : ' -> '),
    property(
      'target',
      fqnExpr.noparse(),
    ),
  ),
)

export const incomingRelationExpr = zodOp(schemas.incomingRelationExpr)(
  merge(
    print('-> '),
    property(
      'incoming',
      fqnExpr.noparse(),
    ),
  ),
)

export const outgoingRelationExpr = zodOp(schemas.outgoingRelationExpr)(
  merge(
    property(
      'outgoing',
      fqnExpr.noparse(),
    ),
    print(' ->'),
  ),
)

export const inOutRelationExpr = zodOp(schemas.inoutRelationExpr)(
  merge(
    print('-> '),
    property(
      'inout',
      fqnExpr.noparse(),
    ),
    print(' ->'),
  ),
)

export const relationExpr = zodOp(schemas.relationExpr)(({ ctx, exec }) => {
  if ('source' in ctx) {
    return exec(ctx, directRelationExpr.noparse())
  }
  if ('incoming' in ctx) {
    return exec(ctx, incomingRelationExpr.noparse())
  }
  if ('outgoing' in ctx) {
    return exec(ctx, outgoingRelationExpr.noparse())
  }
  if ('inout' in ctx) {
    return exec(ctx, inOutRelationExpr.noparse())
  }
  nonexhaustive(ctx)
})

export const relationExprOrWhere = zodOp(schemas.relationExprOrWhere)(({ ctx, exec }) => {
  if ('where' in ctx) {
    exec(ctx.where.expr, relationExpr.noparse())
    exec(
      ctx.where.condition,
      indent(
        print('where'),
        indent(
          whereOperator.noparse(),
        ),
      ),
    )
    return
  }
  return exec(ctx, relationExpr.noparse())
})

export const relationExprCustom = zodOp(schemas.relationExprCustom)(({ ctx: { customRelation }, exec }) => {
  exec(
    customRelation.expr,
    relationExprOrWhere.noparse(),
  )

  const customOp = withctx(customRelation)(
    body('with')(
      titleProperty(),
      descriptionProperty(),
      technologyProperty(),
      notationProperty(),
      markdownProperty('notes'),
      property('navigateTo'),
      styleProperties(),
      property('head'),
      property('tail'),
      property('line'),
    ),
  )
  const hasWhere = 'where' in customRelation.expr

  if (hasWhere) {
    exec(customRelation, indent(customOp))
  } else {
    exec(customRelation, space(), customOp)
  }
})

export const relationExprAny = zodOp(schemas.relationExprAny)(({ ctx, exec }) => {
  if ('customRelation' in ctx) {
    return exec(ctx, relationExprCustom.noparse())
  }
  return exec(ctx, relationExprOrWhere.noparse())
})

// ──────────────────────────────────────────────
// Expression dispatcher (expression.ts types)
// ──────────────────────────────────────────────

export const expression = zodOp(schemas.expression)(({ ctx, exec }) => {
  if ('custom' in ctx) {
    return exec(ctx, fqnExprCustom.noparse())
  }
  if ('customRelation' in ctx) {
    return exec(ctx, relationExprCustom.noparse())
  }
  if ('wildcard' in ctx || 'ref' in ctx || 'elementKind' in ctx || 'elementTag' in ctx) {
    return exec(ctx, fqnExpr.noparse())
  }
  if ('source' in ctx || 'incoming' in ctx || 'outgoing' in ctx || 'inout' in ctx) {
    return exec(ctx, relationExpr.noparse())
  }
  if ('where' in ctx) {
    const { expr, condition } = ctx.where
    if ('source' in expr || 'incoming' in expr || 'outgoing' in expr || 'inout' in expr) {
      return exec({
        where: {
          expr,
          condition,
        },
      }, relationExprOrWhere.noparse())
    }
    return exec({ where: { expr, condition } }, fqnExprOrWhere.noparse())
  }
  nonexhaustive(ctx)
})
