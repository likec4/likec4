import type { ParsedLikeC4LangiumDocument } from '../../ast'
import {
  type ModelFqnExpr,
  type ModelRelationExpr,
  invariant,
  isViewRulePredicate,
  ViewId,
} from '@likec4/core'
import { describe } from 'vitest'
import { test as it } from '../../test'

const elementSource = `
  specification {
    element system
    element microservice
    element webapp
    element service
    tag legacy
    tag v1
    tag v2
    tag v3
  }
  model {
    cloud = system {
      api = microservice { #v1 }
      ui = webapp { #v1 }
      worker = service { #v1 }
      old = service { #legacy #v1 }
      next = service { #v3 }
    }
  }
  views {
    view index {
      include cloud.*
        where
          not (kind is microservice or kind is webapp)
          and tag is not #legacy
          and (tag is #v1 or tag is #v2)
    }
    view negatedOr {
      include cloud.*
        where not tag is #v3 or kind is service
    }
    view doubleNegation {
      include cloud.*
        where not not tag is #v1
    }
  }
`

const relationSource = `
  specification {
    element component
    relationship r
    relationship other
    tag alpha
  }
  model {
    a = component
    b = component
    c = component
    a -[r]-> b
    a -[other]-> c #alpha
  }
  views {
    view rel {
      include * -> * where not kind is r and tag is #alpha
    }
  }
`

function conditionOf(doc: ParsedLikeC4LangiumDocument, id: ViewId) {
  const view = doc.c4Views.find(view => view.id === id)
  invariant(view?._type === 'element', `Expected element view "${id}"`)
  const rule = view.rules[0]
  invariant(rule, `Expected a rule in view "${id}"`)
  invariant(isViewRulePredicate(rule), `Expected a predicate rule in view "${id}"`)
  const where = rule.include?.[0] as ModelFqnExpr.Where | ModelRelationExpr.Where | undefined
  invariant(where, `Expected an include predicate in view "${id}"`)
  return where.where.condition
}

// https://github.com/likec4/likec4/issues/3739
describe('Issue 3739 - "not" in a "where" predicate applies only to the following condition', () => {
  it('binds "not" tighter than "and" and "or" in element predicates', async ({ expect, t }) => {
    const { document, errors } = await t.validate(elementSource)
    expect(errors).toEqual([])

    const doc = t.likec4.ModelParser.parse(document)
    expect(conditionOf(doc, ViewId('index'))).toStrictEqual({
      and: [
        {
          not: {
            or: [
              { kind: { eq: 'microservice' } },
              { kind: { eq: 'webapp' } },
            ],
          },
        },
        { tag: { neq: 'legacy' } },
        {
          or: [
            { tag: { eq: 'v1' } },
            { tag: { eq: 'v2' } },
          ],
        },
      ],
    })
    expect(conditionOf(doc, ViewId('negatedOr'))).toStrictEqual({
      or: [
        { not: { tag: { eq: 'v3' } } },
        { kind: { eq: 'service' } },
      ],
    })
    expect(conditionOf(doc, ViewId('doubleNegation'))).toStrictEqual({
      not: {
        not: { tag: { eq: 'v1' } },
      },
    })
  })

  it('filters elements by the documented logical-operators example', async ({ expect, t }) => {
    const { errors } = await t.validate(elementSource)
    expect(errors).toEqual([])

    const model = await t.buildModel()
    const view = model.views[ViewId('index')]!
    expect(view.nodes.map(n => n.id)).toEqual(['cloud.worker'])
  })

  it('binds "not" tighter than "and" in relationship predicates', async ({ expect, t }) => {
    const { document, errors } = await t.validate(relationSource)
    expect(errors).toEqual([])

    const doc = t.likec4.ModelParser.parse(document)
    expect(conditionOf(doc, ViewId('rel'))).toStrictEqual({
      and: [
        { not: { kind: { eq: 'r' } } },
        { tag: { eq: 'alpha' } },
      ],
    })
  })

  it('filters relationships by a negated condition', async ({ expect, t }) => {
    const { errors } = await t.validate(relationSource)
    expect(errors).toEqual([])

    const model = await t.buildModel()
    const view = model.views[ViewId('rel')]!
    expect(view.edges.map(e => [e.source, e.target])).toEqual([['a', 'c']])
  })
})
