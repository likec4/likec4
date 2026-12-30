import { describe, it } from 'vitest'
import { Builder } from '../../../../builder'
import { TestHelper } from '../../__test__/TestHelper'

describe('RelationPredicate', () => {
  const builder = Builder.specification({
    elements: {
      el: {},
    },
    deployments: {
      node: {},
    },
    tags: {
      next: {},
      alpha: {},
    },
  }).model(({ el, rel }, _) =>
    _(
      el('client'),
      el('cloud'),
      el('cloud.ui', { tags: ['next'] }),
      el('cloud.backend'),
      el('cloud.backend.api'),
      el('cloud.db'),
      rel('client', 'cloud.ui'),
      rel('cloud.ui', 'cloud.backend.api', { tags: ['next'] }),
      rel('cloud.backend.api', 'cloud.db'),
    )
  )

  const { $include, $exclude } = TestHelper

  describe('* -> * where participant is', () => {
    const t = TestHelper.from(
      builder.deployment((_, deploymentModel) =>
        deploymentModel(
          _.node('a'),
          _.node('a.b'),
          _.node('a.b.c').with(_.instanceOf('cloud.ui')),
          _.node('a.b.d').with(_.instanceOf('api', 'cloud.backend.api', { tags: ['alpha'] })),
          _.node('a.b.d.e', { tags: ['alpha'] }).with(_.instanceOf('cloud.db')),
          _.rel('a.b.d.api', 'a.b.d.e'),
        )
      ),
    )

    describe('model', () => {
      it('should exclude relation when properties match', () => {
        t.expectComputedView(
          $include('a.b.c.ui -> a.b.d.api'),
          $exclude('a.b.c.ui -> a.b.d.api', { where: 'source.tag is #next' }),
        ).toHave({
          nodes: [],
          edges: [],
        })
      })

      it('should exclude relation when properties do not match', () => {
        t.expectComputedView(
          $include('a.b.c.ui -> a.b.d.api'),
          $exclude('a.b.c.ui -> a.b.d.api', { where: 'source.tag is #alpha' }),
        ).toHave({
          nodes: ['a.b.c.ui', 'a.b.d', 'a.b.d.api'],
          edges: ['a.b.c.ui -> a.b.d.api'],
        })
      })
    })

    describe('instance', () => {
      it('should include relation when model properties match', () => {
        t.expectComputedView($include('a.b.c.ui -> a.b.d.api', { where: 'source.tag is #next' })).toHave({
          nodes: ['a.b.c.ui', 'a.b.d', 'a.b.d.api'],
          edges: ['a.b.c.ui -> a.b.d.api'],
        })
      })

      it('should include relation when deployment properties match', () => {
        t.expectComputedView($include('a.b.c.ui -> a.b.d.api', { where: 'target.tag is #alpha' })).toHave({
          nodes: ['a.b.c.ui', 'a.b.d', 'a.b.d.api'],
          edges: ['a.b.c.ui -> a.b.d.api'],
        })
      })

      it('should not include relation when neither model nor deployment properties match', () => {
        t.expectComputedView($include('a.b.c.ui -> a.b.d.api', { where: 'source.tag is #alpha' })).toHave({
          nodes: [],
          edges: [],
        })
      })
    })

    describe('node', () => {
      it('should include relation when properties match', () => {
        t.expectComputedView($include('a.b.d.api -> a.b.d.e', { where: 'target.tag is #alpha' })).toHave({
          nodes: ['a.b.d.api', 'a.b.d.e'],
          edges: ['a.b.d.api -> a.b.d.e'],
        })
      })

      it('should include relation when properties do not match', () => {
        t.expectComputedView($include('a.b.d.api -> a.b.d.e', { where: 'target.tag is #next' })).toHave({
          nodes: [],
          edges: [],
        })
      })
    })
  })

  describe('relationship drawn to a deployment node', () => {
    // Only the deployment nodes are in the view, so cloud.ui -> cloud.backend.api is drawn as a.b -> a.c
    const t = TestHelper.from(
      builder.deployment((_, deploymentModel) =>
        deploymentModel(
          _.node('a'),
          _.node('a.b', { tags: ['alpha'] }).with(_.instanceOf('cloud.ui')),
          _.node('a.c').with(_.instanceOf('api', 'cloud.backend.api')),
        )
      ),
    )

    it('should include relation when the deployment node matches', () => {
      t.expectComputedView($include('a.b -> a.c', { where: 'source.tag is #alpha' })).toHave({
        nodes: ['a.b', 'a.c'],
        edges: ['a.b -> a.c'],
      })
    })

    it('should exclude relation when the deployment node matches', () => {
      t.expectComputedView(
        $include('a.b'),
        $include('a.c'),
        $exclude('* -> *', { where: 'source.tag is #alpha' }),
      ).toHave({
        nodes: ['a.b', 'a.c'],
        edges: [],
      })
    })

    it('should exclude relation when the relationship endpoint matches', () => {
      t.expectComputedView(
        $include('a.b'),
        $include('a.c'),
        $exclude('* -> *', { where: 'source.tag is #next' }),
      ).toHave({
        nodes: ['a.b', 'a.c'],
        edges: [],
      })
    })

    it('should keep relation when neither matches', () => {
      t.expectComputedView(
        $include('a.b'),
        $include('a.c'),
        $exclude('* -> *', { where: 'target.tag is #alpha' }),
      ).toHave({
        nodes: ['a.b', 'a.c'],
        edges: ['a.b -> a.c'],
      })
    })
  })
})
