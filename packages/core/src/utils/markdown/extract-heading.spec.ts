import { describe, expect, it } from 'vitest'
import { extractHeading } from './extract-heading'

describe('extractHeading', () => {
  it('returns the plain text of the first heading', () => {
    expect(extractHeading('Intro\n\n## The **main** `part`\n\n# Later')).toBe('The main part')
    expect(extractHeading('Setext\n===\n')).toBe('Setext')
  })

  it('ignores code, nested and empty headings', () => {
    expect(extractHeading('```sh\n# comment\n```\n\n> # Quote\n\n#\n\n# Title')).toBe('Title')
  })

  it('returns null without a heading', () => {
    expect(extractHeading('Just text')).toBeNull()
    expect(extractHeading('')).toBeNull()
  })

  it('resolves refs', () => {
    expect(extractHeading('# About [[cloud.api]]')).toBe('About cloud.api')
    expect(extractHeading('# About [[cloud.api]]', () => 'API')).toBe('About API')
  })
})
