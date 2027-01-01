import type { ElementViewRule, Tag } from '@likec4/core/types'
import type * as z from 'zod/v4'
import { type ViewsBuilder, Builder } from '@likec4/core/builder'
import { describe, expect as viExpect, it } from 'vitest'
import { schemas } from '../schemas'
import { materialize } from './base'
import {
  deploymentView as deploymentViewOp,
  dynamicView as dynamicViewOp,
  elementView as elementViewOp,
  viewRuleAutoLayout,
  views as viewsOp,
} from './views'

const builder = Builder
  .specification({
    elements: {
      actor: {},
      system: {},
      component: {},
    },
    relationships: {
      likes: {},
      uses: {},
    },
    tags: {
      tag1: {},
      tag2: {},
    },
    metadataKeys: ['key1', 'key2'],
  })
  .model(({ actor, system, component }, _) =>
    _(
      actor('customer'),
      system('cloud'),
      component('cloud.frontend'),
      component('cloud.backend'),
      component('cloud.backend.api'),
      system('email'),
      system('sms'),
    )
  )

const {
  views: {
    view,
    viewOf,
    deploymentView,
    dynamicView,
    $step,
    views,
    $rules,
    $style,
    $include,
    $autoLayout,
    $exclude,
    $includeAncestors,
  },
} = builder.helpers()

type T = typeof builder['Types']

function expect(...builders: Array<(input: ViewsBuilder<T>) => any>) {
  const data = builder
    .with(
      // @ts-ignore
      views(...builders),
    )
    .build()
  return viExpect(
    materialize(viewsOp(), data.views),
  )
}

describe('view', () => {
  it('prints styled nested deployment groups', () => {
    viExpect(materialize(deploymentViewOp(), {
      id: 'prod',
      rules: [{
        title: 'Application',
        color: 'amber',
        border: 'solid',
        opacity: 20,
        groupRules: [
          { include: [{ ref: { deployment: 'prod.app1' } }] },
          {
            title: null,
            groupRules: [
              { exclude: [{ ref: { deployment: 'prod.app2' } }] },
            ],
          },
        ],
      }],
    })).toMatchInlineSnapshot(`
      "deployment view prod {
        group 'Application' {
          color amber
          border solid
          opacity 20%
          include prod.app1
          group {
            exclude prod.app2
          }
        }
      }"
    `)
  })

  it('prints rank rules of element views', () => {
    viExpect(materialize(elementViewOp(), {
      id: 'index',
      rules: [
        { include: [{ wildcard: true }] },
        { rank: 'same', targets: [{ ref: { model: 'cloud.frontend' } }, { ref: { model: 'cloud.backend' } }] },
        { rank: 'source', targets: [{ ref: { model: 'customer' } }] },
      ],
    })).toMatchInlineSnapshot(`
      "view index {
        include *
        rank same {
          cloud.frontend, cloud.backend
        }
        rank source {
          customer
        }
      }"
    `)
  })

  it('prints rank rules of deployment views', () => {
    viExpect(materialize(deploymentViewOp(), {
      id: 'prod',
      rules: [
        { include: [{ ref: { deployment: 'prod' }, selector: 'descendants' }] },
        { rank: 'min', targets: [{ ref: { deployment: 'prod.eu.lb' } }, { ref: { deployment: 'prod.us.lb' } }] },
        { rank: 'sink', targets: [{ ref: { model: 'cloud.backend.api' } }] },
      ],
    })).toMatchInlineSnapshot(`
      "deployment view prod {
        include prod.**
        rank min {
          prod.eu.lb, prod.us.lb
        }
        rank sink {
          cloud.backend.api
        }
      }"
    `)
  })

  it('should print element view', () => {
    expect(
      view(
        'index',
        $rules(
          $include('*'),
          $exclude('-> cloud.*'),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          include *
          exclude -> cloud.*
        }
      }"
    `)
  })

  it('should print element view properties', () => {
    expect(
      view(
        'index',
        {
          title: 'Index',
          order: 3,
          tags: ['tag1'],
          description: {
            md: 'Cloud **description**',
          },
          links: [
            { url: '../some/relative' },
            { url: 'https://example.com', title: 'repo' },
          ],
        },
        $include('* -> cloud._'),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          #tag1
          title 'Index'
          order 3
          description '''
            Cloud **description**
          '''
          link ../some/relative
          link https://example.com 'repo'
          
          include * -> cloud._
        }
      }"
    `)
  })

  it('should print view routing', () => {
    expect(
      view(
        'index',
        {
          routing: 'ortho',
        },
        $include('*'),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          routing ortho
          
          include *
        }
      }"
    `)
  })

  it('should print multiple element views', () => {
    expect(
      view(
        'index',
        $include('* -> *'),
      ),
      view(
        'cloud',
        $rules(
          $include('*'),
          $exclude('cloud.** <-> cloud.frontend'),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        
        view index {
          include * -> *
        }
        
        view cloud {
          include *
          exclude cloud.** <-> cloud.frontend
        }
      }"
    `)
  })

  it('should print autolayout rule', () => {
    expect(
      view(
        'index',
        $autoLayout('LR'),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          autoLayout LeftRight
        }
      }"
    `)

    expect(
      view(
        'index',
        $autoLayout('RL', { rank: 101, node: 102 }),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          autoLayout RightLeft 101 102
        }
      }"
    `)

    expect(
      view(
        'index',
        $autoLayout('TB', { rank: 101, node: 102, compound: 103 }),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          autoLayout TopBottom 101 102 103
        }
      }"
    `)
  })

  it('writes 0 for an unset rankSep or nodeSep before compoundSep', () => {
    const printRule = (rule: z.input<typeof schemas.views.viewRuleAutoLayout>) =>
      materialize(viewRuleAutoLayout(), rule)
    viExpect(printRule({ direction: 'TB', rankSep: 120, compoundSep: 150 })).toBe('autoLayout TopBottom 120 0 150')
    viExpect(printRule({ direction: 'TB', compoundSep: 150 })).toBe('autoLayout TopBottom 0 0 150')
    viExpect(printRule({ direction: 'TB', rankSep: null, nodeSep: 110, compoundSep: 150 })).toBe(
      'autoLayout TopBottom 0 110 150',
    )
    // without compoundSep the output stays as before
    viExpect(printRule({ direction: 'TB', rankSep: 120 })).toBe('autoLayout TopBottom 120')
    viExpect(printRule({ direction: 'TB', nodeSep: 110 })).toBe('autoLayout TopBottom')
  })

  it('should print scoped element view', () => {
    expect(
      viewOf(
        'index',
        'cloud.backend',
        {
          title: 'Index',
          tags: ['tag1'],
          description: {
            md: 'Cloud **description**',
          },
          links: [
            { url: '../some/relative' },
            { url: 'https://example.com', title: 'repo' },
          ],
        },
        $rules(
          $include('*'),
          $exclude('cloud.frontend'),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index of cloud.backend {
          #tag1
          title 'Index'
          description '''
            Cloud **description**
          '''
          link ../some/relative
          link https://example.com 'repo'
          
          include *
          exclude cloud.frontend
        }
      }"
    `)
  })

  it('should print view rules', () => {
    expect(
      view(
        'index',
        $rules(
          $include('*', 'cloud', '* -> cloud._'),
          $style('cloud.backend', {
            iconPosition: 'right',
            multiple: true,
          }),
          $include('* -> *', '* <-> cloud._', 'cloud.backend.api'),
          $style(['cloud.*', 'cloud._'], {
            color: 'primary',
            shape: 'bucket',
          }),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          include
            *,
            cloud,
            * -> cloud._
          
          style cloud.backend {
            iconPosition right
            multiple true
          }
          include
            * -> *,
            * <-> cloud._,
            cloud.backend.api
          
          style cloud.*, cloud._ {
            shape bucket
            color primary
          }
        }
      }"
    `)
  })

  it('should print view rules where', () => {
    expect(
      view(
        'index',
        $rules(
          $include('* -> *', {
            where: 'source.tag is #tag1',
          }),
          $include('cloud.backend'),
          $include('*', {
            where: {
              and: [
                'kind is not system',
                'tag is #tag1',
              ],
            },
          }),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          include * -> *
            where
              source.tag is #tag1
          
          include cloud.backend
          include *
            where
              kind is not system
              and tag is #tag1
        }
      }"
    `)
  })

  it('should print relationship style rules', () => {
    const data = builder
      .with(
        // @ts-ignore
        views(view('index', $rules($include('*')))),
      )
      .build()
    const index = data.views['index']
    if (!index || index._type !== 'element') {
      throw new Error('Element view index not found')
    }
    const rules: ElementViewRule[] = [
      ...index.rules,
      { relationshipStyle: { where: { tag: { eq: 'tag1' as Tag } }, color: 'red', line: 'solid' } },
      {
        relationshipStyle: {
          where: { or: [{ tag: { neq: 'tag2' as Tag } }, { kind: { eq: 'uses' } }] },
          head: 'diamond',
          tail: 'dot',
        },
      },
    ]
    viExpect(materialize(viewsOp(), { index: { ...index, rules } })).toMatchInlineSnapshot(`
      "views {
        view index {
          include *
          style relationship.tag = #tag1 {
            color red
            line solid
          }
          style relationship.tag != #tag2, relationship.kind = uses {
            head diamond
            tail dot
          }
        }
      }"
    `)
  })

  it('should print braces for a relationship style without properties', () => {
    const data = builder
      .with(
        // @ts-ignore
        views(view('index', $rules($include('*')))),
      )
      .build()
    const index = data.views['index']
    if (!index || index._type !== 'element') {
      throw new Error('Element view index not found')
    }
    const rules: ElementViewRule[] = [
      ...index.rules,
      { relationshipStyle: { where: { kind: { eq: 'uses' } } } },
    ]
    viExpect(materialize(viewsOp(), { index: { ...index, rules } })).toMatchInlineSnapshot(`
      "views {
        view index {
          include *
          style relationship.kind = uses {}
        }
      }"
    `)
  })

  it('should accept only tag and kind conditions in relationship styles', () => {
    const accepts = (where: unknown) =>
      schemas.views.viewRuleRelationshipStyle.safeParse({ relationshipStyle: { where } }).success
    viExpect(accepts({ tag: 'tag1' })).toBe(true)
    viExpect(accepts({ or: [{ tag: { neq: 'tag2' } }, { kind: 'uses' }] })).toBe(true)
    viExpect(accepts({ and: [{ tag: 'tag1' }, { kind: 'uses' }] })).toBe(false)
    viExpect(accepts({ metadata: { key: 'env', value: 'prod' } })).toBe(false)
    viExpect(accepts({ or: [] })).toBe(false)
  })

  it('should print style rule notation', () => {
    expect(
      view(
        'index',
        $rules(
          $style('cloud.backend', {
            notation: 'multiline\ncomponent',
          }),
        ),
      ),
    ).toMatchInlineSnapshot(`
      "views {
        view index {
          style cloud.backend {
            notation '
              multiline
              component
            '
          }
        }
      }"
    `)
  })

  describe('includeAncestors', () => {
    it('should print includeAncestors true', () => {
      expect(
        deploymentView(
          'deployment',
          $rules(
            $includeAncestors(true),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          deployment view deployment {
            includeAncestors true
          }
        }"
      `)
    })

    it('should print includeAncestors false', () => {
      expect(
        deploymentView(
          'deployment',
          $rules(
            $includeAncestors(false),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          deployment view deployment {
            includeAncestors false
          }
        }"
      `)
    })
  })

  it('should print deployment view order', () => {
    const result = expect(
      deploymentView(
        'deployment',
        {
          title: 'Deployment',
          order: 2,
        },
        $include('*'),
      ),
    )
    result.toContain('deployment view deployment {\n    title \'Deployment\'\n    order 2')
    result.toContain('include *')
  })

  describe('dynamic view', () => {
    it('should print dynamic view order', () => {
      const result = expect(
        dynamicView(
          'test',
          {
            title: 'Flow',
            order: 1,
          },
          $step('cloud.frontend -> cloud.backend.api'),
        ),
      )
      result.toContain('dynamic view test {\n    title \'Flow\'\n    order 1')
      result.toContain('cloud.frontend -> cloud.backend.api')
    })

    it('should print steps', () => {
      expect(
        dynamicView(
          'test',
          $rules(
            $step('cloud.frontend -> cloud.backend.api', {
              title: 'Test step',
              with: {
                color: 'gray',
                notes: {
                  md: '**MD**',
                },
              },
            }),
            $step.loop(
              'cloud.backend.api -> cloud.backend.api',
            ),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          dynamic view test {
            cloud.frontend -> cloud.backend.api 'Test step' {
              notes '''
                **MD**
              '''
              color gray
            }
            loop {
              cloud.backend.api -> cloud.backend.api
            }
          }
        }"
      `)
    })

    it('should print step series', () => {
      expect(
        dynamicView(
          'test',
          $rules(
            $step.series(
              'customer',
              '-> cloud.frontend',
              '-> cloud.backend.api',
              '-> cloud.frontend',
            ),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          dynamic view test {
            customer
              -> cloud.frontend
              -> cloud.backend.api
              -> cloud.frontend
          }
        }"
      `)
    })

    it('should print a backward step from its target', () => {
      viExpect(materialize(dynamicViewOp(), {
        id: 'test',
        steps: [
          { source: 'customer', target: 'cloud' },
          { source: 'cloud', target: 'customer', title: 'Reply', color: 'gray', isBackward: true },
        ],
      })).toMatchInlineSnapshot(`
        "dynamic view test {
          customer -> cloud
          customer <- cloud 'Reply' {
            color gray
          }
        }"
      `)
    })

    it('should print backward steps of a series as chained steps', () => {
      viExpect(materialize(dynamicViewOp(), {
        id: 'test',
        steps: [{
          _type: 'series',
          steps: [
            { source: 'customer', target: 'cloud' },
            { source: 'cloud', target: 'email', kind: 'uses' },
            { source: 'email', target: 'cloud', title: 'Sent', isBackward: true },
            { source: 'cloud', target: 'customer', kind: 'likes', isBackward: true },
          ],
        }],
      })).toMatchInlineSnapshot(`
        "dynamic view test {
          customer
            -> cloud
            -[uses]-> email
            -> cloud 'Sent'
            -[likes]-> customer
        }"
      `)
    })

    it('should print try catch', () => {
      expect(
        dynamicView(
          'test',
          $rules(
            $step.try({
              try: [
                'cloud -> cloud',
                'cloud.frontend -> cloud.backend',
              ],
              catch: [
                'cloud.backend -> cloud.backend',
              ],
              finally: [
                'cloud.backend -> cloud.backend',
              ],
            }),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          dynamic view test {
            try {
              cloud -> cloud
              cloud.frontend -> cloud.backend
            } catch {
              cloud.backend -> cloud.backend
            } finally {
              cloud.backend -> cloud.backend
            }
          }
        }"
      `)
    })

    it('should print alt', () => {
      expect(
        dynamicView(
          'test',
          $rules(
            $step('cloud', 'cloud', {
              with: {
                kind: 'likes',
              },
            }),
            $step.alt(
              $step.when(
                'cloud -> cloud',
                'cloud.frontend -> cloud.backend',
              ),
              $step.if(
                'cloud.frontend -> cloud.backend',
              ),
              $step.else(
                'cloud.backend -> cloud.backend',
              ),
            ),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          dynamic view test {
            cloud -[likes]-> cloud
            alt {
              when {
                cloud -> cloud
                cloud.frontend -> cloud.backend
              }
              if {
                cloud.frontend -> cloud.backend
              }
              else {
                cloud.backend -> cloud.backend
              }
            }
          }
        }"
      `)
    })

    it('should print other subflows', () => {
      expect(
        dynamicView(
          'test',
          {
            title: 'Folder / All / subflows',
            tags: ['tag1', 'tag2'],
            links: [
              'https://likec4.com',
              {
                url: 'https://example.com',
                title: 'Example',
              },
            ],
          },
          $rules(
            $step('cloud', 'cloud', {
              with: {
                kind: 'likes',
              },
            }),
            $step.loop(
              $step.opt(
                $step('cloud -> customer'),
                $step.break(
                  'customer -> cloud',
                ),
              ),
            ),
            $step.parallel(
              $step.series(
                'customer',
                ['-> cloud.frontend', { title: 'Goes to frontend' }],
                ['-> cloud.backend.api', { title: 'Calls backend', description: { md: '**Makes** API call' } }],
                ['-> cloud.frontend', { title: 'Returns to frontend' }],
              ),
              $step.series(
                'cloud.backend.api',
                ['-> email', { title: 'Sends email' }],
                '-> customer',
              ),
            ),
          ),
        ),
      ).toMatchInlineSnapshot(`
        "views {
          dynamic view test {
            #tag1, #tag2
            title 'Folder / All / subflows'
            link https://likec4.com
            link https://example.com 'Example'
            
            cloud -[likes]-> cloud
            loop {
              opt {
                cloud -> customer
                break {
                  customer -> cloud
                }
              }
            }
            par {
              customer
                -> cloud.frontend 'Goes to frontend'
                -> cloud.backend.api 'Calls backend' {
                  description '''
                    **Makes** API call
                  '''
                }
                -> cloud.frontend 'Returns to frontend'
              
              cloud.backend.api
                -> email 'Sends email'
                -> customer
            }
          }
        }"
      `)
    })
  })
})
