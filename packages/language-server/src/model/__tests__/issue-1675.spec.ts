// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { AstUtils } from 'langium'
import { keys } from 'remeda'
import { describe } from 'vitest'
import { ast } from '../../ast'
import { test } from '../../test'

const it = test

// https://github.com/likec4/likec4/issues/1675
describe('issue #1675: inline tag declaration', () => {
  it('declares a tag inline where it is used, without a specification declaration', async ({ expect, t }) => {
    const { diagnostics } = await t.validate(`
    specification {
      element component
      relationship uses
    }
    model {
      component a {
        #inline
      }
      component b
      a -[uses]-> b #inline
    }
    views {
      view index {
        #inline
        include *
      }
    }
    `)
    expect(diagnostics).to.be.empty

    const model = await t.buildModel()
    expect(model.elements['a']?.tags).toEqual(['inline'])
    const relation = Object.values(model.relations).at(0)
    expect(relation?.tags).toEqual(['inline'])
    expect(model.views['index']?.tags).toEqual(['inline'])
    // the tag is registered in the specification, with an assigned color
    expect(keys(model.specification.tags)).toEqual(['inline'])
    expect(model.specification.tags['inline']?.color).to.be.a('string')
  })

  it('resolves an inline tag declared in another document', async ({ expect, t }) => {
    await t.addDocument(`
      specification {
        element component
      }
      model {
        component a {
          #shared
        }
      }
    `)
    await t.addDocument(`
      model {
        component b {
          #shared
        }
      }
    `)
    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const model = await t.buildModel()
    expect(model.elements['a']?.tags).toEqual(['shared'])
    expect(model.elements['b']?.tags).toEqual(['shared'])
    expect(keys(model.specification.tags)).toEqual(['shared'])
  })

  it('prefers the specification declaration over an inline declaration', async ({ expect, t }) => {
    const { diagnostics, document } = await t.validate(`
    specification {
      element component
      tag colored {
        color gray
      }
    }
    model {
      component a {
        #colored
      }
    }
    `)
    expect(diagnostics).to.be.empty

    const resolvedTypes = AstUtils.streamAllContents(document.parseResult.value)
      .filter(ast.isTagRef)
      .map(ref => ref.tag.ref?.$type)
      .toArray()
    expect(resolvedTypes).toEqual(['Tag'])

    const model = await t.buildModel()
    expect(model.elements['a']?.tags).toEqual(['colored'])
    expect(model.specification.tags['colored']).toEqual({ color: 'gray' })
  })

  it('does not let an inline declaration in one document overwrite a specification color from another', async ({ expect, t }) => {
    await t.addDocument(`
      specification {
        element component
        tag shared {
          color gray
        }
      }
    `)
    await t.addDocument(`
      model {
        component a {
          #shared
        }
      }
    `)
    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const model = await t.buildModel()
    expect(model.specification.tags['shared']).toEqual({ color: 'gray' })
  })

  it('allows filtering by an inline-declared tag in where, and rejects an undeclared tag used only in an expression', async ({ expect, t }) => {
    const { diagnostics } = await t.validate(`
    specification {
      element component
    }
    model {
      component a {
        #probe
      }
      component b
    }
    views {
      view index {
        include * where tag is #probe
      }
      view empty {
        include * where tag is #absent
      }
    }
    `)
    expect(diagnostics.map(d => d.message)).toEqual([
      `Could not resolve reference to TagLike named '#absent'.`,
    ])

    const model = await t.buildModel()
    expect(model.elements['a']?.tags).toEqual(['probe'])
    expect(keys(model.specification.tags)).toEqual(['probe'])
  })

  it('registers inline tags named like Object.prototype members', async ({ expect, t }) => {
    const { diagnostics } = await t.validate(`
    specification {
      element component
    }
    model {
      component a {
        #constructor
        #toString
        #__proto__
      }
    }
    `)
    expect(diagnostics).to.be.empty

    const model = await t.buildModel()
    expect(model.elements['a']?.tags).toEqual(['constructor', 'toString', '__proto__'])
    expect(keys(model.specification.tags).sort()).toEqual(['__proto__', 'constructor', 'toString'])
    expect(model.specification.tags['constructor']?.color).to.be.a('string')
    expect(model.specification.tags['toString']?.color).to.be.a('string')
    expect(model.specification.tags['__proto__']?.color).to.be.a('string')
  })

  it('registers an explicit specification tag named like an Object.prototype member', async ({ expect, t }) => {
    const { diagnostics } = await t.validate(`
    specification {
      element component
      tag constructor {
        color gray
      }
    }
    model {
      component a {
        #constructor
      }
    }
    `)
    expect(diagnostics).to.be.empty

    const model = await t.buildModel()
    expect(model.elements['a']?.tags).toEqual(['constructor'])
    expect(model.specification.tags['constructor']).toEqual({ color: 'gray' })
  })
})
