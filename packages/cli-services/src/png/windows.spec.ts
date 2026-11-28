import { describe, expect, it } from 'vitest'
import { escapeCmdArgument } from './windows'

describe('cmd.exe argument quoting', () => {
  it('quotes a path that contains a space', () => {
    expect(escapeCmdArgument('C:\\work\\My Diagrams')).toBe('"C:\\work\\My Diagrams"')
  })

  it('leaves a plain token unchanged', () => {
    expect(escapeCmdArgument('export')).toBe('export')
  })

  it('quotes an empty argument', () => {
    expect(escapeCmdArgument('')).toBe('""')
  })
})
