import type { ElementStyle } from '@likec4/core/types'
import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CompoundNodeContainer } from './CompoundNodeContainer'

function render(style: ElementStyle) {
  const nodeProps = {
    data: { color: 'primary', depth: 1, style },
  } as ComponentProps<typeof CompoundNodeContainer>['nodeProps']
  return renderToStaticMarkup(<CompoundNodeContainer nodeProps={nodeProps}>title</CompoundNodeContainer>)
}

describe('CompoundNodeContainer', () => {
  it('renders a copy behind the container with `multiple true`', () => {
    expect(render({ multiple: true })).toContain('<div aria-hidden="true" class="likec4-compound-multiple"></div>title')
  })

  it('renders only the container by default and with `multiple false`', () => {
    expect(render({})).not.toContain('likec4-compound-multiple')
    expect(render({ multiple: false })).not.toContain('likec4-compound-multiple')
  })
})
