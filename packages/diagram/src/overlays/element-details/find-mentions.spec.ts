import { Builder } from '@likec4/core/builder'
import { scalar } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { findMentions } from './find-mentions'

const model = Builder.specification({
  elements: ['service'],
  deployments: ['env'],
})
  .model((m, _) =>
    _(
      m.service('api', { description: { md: 'Self link [[api]]' } }),
      m.service('api2'),
      m.service('byDescription', { description: { md: 'Calls [[api]]' } }),
      m.service('byLabelInSummary', { summary: { md: 'Calls [[api|the API]]' }, description: 'Text' }),
      m.service('other', { description: { md: 'Calls [[api2]] and [[view:api]], not api' } }),
      m.service('code', { description: { md: 'Write `[[api]]` to link' } }),
      m.service('plainText', { description: '[[api]]' }),
    )
  )
  .deployment((d, _) =>
    _(
      d.env('prod', { description: { md: 'Hosts [[api]]' } }).with(
        d.instanceOf('inherited', 'byDescription'),
        d.instanceOf('own', 'api2', { description: { md: 'Next to [[api]]' } }),
      ),
    )
  )
  .views((v, _) =>
    _(
      v.view('index', { description: { md: 'Shows [[api]]' } }, v.$include('*')),
      v.view('api', v.$include('*')),
    )
  )
  .toLikeC4Model()

function mentionsOf(fqn: string) {
  const { elements, deployments, views } = findMentions(model, scalar.Fqn(fqn))
  return {
    elements: elements.map(e => e.id),
    deployments: deployments.map(d => d.id),
    views: views.map(v => v.id),
  }
}

describe('findMentions', () => {
  it('finds elements, deployment nodes and views with a link to the element', () => {
    expect(mentionsOf('api')).toEqual({
      elements: ['byDescription', 'byLabelInSummary'],
      deployments: ['prod', 'prod.own'],
      views: ['index'],
    })
  })

  it('does not mix elements with similar names', () => {
    expect(mentionsOf('api2')).toEqual({ elements: ['other'], deployments: [], views: [] })
  })

  it('finds nothing for an element without links to it', () => {
    expect(mentionsOf('code')).toEqual({ elements: [], deployments: [], views: [] })
  })
})
