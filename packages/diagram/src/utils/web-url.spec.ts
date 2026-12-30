import { describe, expect, it } from 'vitest'
import { isWebUrl } from './web-url'

describe('isWebUrl', () => {
  it.each(['https://example.com/a?b=1', 'http://localhost:3000'])('takes %s', value => {
    expect(isWebUrl(value)).toBe(true)
  })

  it.each(['team', 'javascript:alert(1)', 'see https://example.com', 'https://', 'https://example.com:port/path'])(
    'does not take %s',
    value => {
      expect(isWebUrl(value)).toBe(false)
    },
  )
})
