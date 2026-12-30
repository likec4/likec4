import { describe, expect, it } from 'vitest'
import { canvasFont, measureTextWidth } from './measure'
import { wrapText } from './wrap'

describe('wrapText', () => {
  const fontSize = 14
  const font = canvasFont(fontSize)
  const lineHeight = fontSize * 1.2

  it('leaves text unchanged when it fits within maxLines', () => {
    const result = wrapText('Short line one\nShort line two', {
      font,
      maxWidth: 200,
      lineHeight,
      maxLines: 2,
    })
    expect(result.lines).toEqual(['Short line one', 'Short line two'])
  })

  it('marks truncated text with an ellipsis that fits maxWidth', () => {
    const text =
      'This is a long description that wraps across more than two lines and therefore gets cut off at maxLines'
    const maxWidth = 180
    const uncut = wrapText(text, { font, maxWidth, lineHeight })
    const result = wrapText(text, {
      font,
      maxWidth,
      lineHeight,
      maxLines: 2,
    })
    expect(uncut.lines.length).toBeGreaterThan(2)
    expect(result.lines).toHaveLength(2)
    expect(result.lines[0]).toBe(uncut.lines[0])
    expect(result.lines[1]).toMatch(/…$/)
    expect(measureTextWidth(result.lines[1]!, fontSize)).toBeLessThanOrEqual(maxWidth)
    expect(result.width).toBeLessThanOrEqual(maxWidth)
  })

  it('drops trailing words when appending an ellipsis would exceed maxWidth', () => {
    const line = 'Alpha beta gamma delta'
    const tightWidth = measureTextWidth(line, fontSize)
    const result = wrapText(`${line}\nnext line`, { font, maxWidth: tightWidth, lineHeight, maxLines: 1 })
    expect(result.lines).toEqual(['Alpha beta gamma…'])
    expect(measureTextWidth(result.lines[0]!, fontSize)).toBeLessThanOrEqual(tightWidth)
  })

  it('marks truncation across explicit line breaks', () => {
    const maxWidth = 200
    const result = wrapText('Line one\nLine two\nLine three', {
      font,
      maxWidth,
      lineHeight,
      maxLines: 2,
    })
    expect(result.lines).toEqual(['Line one', 'Line two…'])
    expect(measureTextWidth(result.lines[1]!, fontSize)).toBeLessThanOrEqual(maxWidth)
  })

  it('truncates a single long word on the last line to fit with an ellipsis', () => {
    const maxWidth = 100
    const result = wrapText('Supercalifragilisticexpialidocious', {
      font,
      maxWidth,
      lineHeight,
      maxLines: 1,
    })
    expect(result.lines).toHaveLength(1)
    expect(result.lines[0]).toMatch(/…$/)
    expect(result.lines[0]!.length).toBeGreaterThan(1)
    expect(measureTextWidth(result.lines[0]!, fontSize)).toBeLessThanOrEqual(maxWidth)
    expect(result.width).toBeLessThanOrEqual(maxWidth)
  })

  it('returns no lines when maxLines is 0', () => {
    const result = wrapText('Some text', {
      font,
      maxWidth: 200,
      lineHeight,
      maxLines: 0,
    })
    expect(result.lines).toEqual([])
    expect(result.width).toBe(0)
  })

  it('marks balanced text truncated by maxLines with an ellipsis fitting maxWidth', () => {
    const text = 'A balanced title or edge label that wraps onto more than two lines when constrained'
    const maxWidth = 180
    const result = wrapText(text, {
      font,
      maxWidth,
      lineHeight,
      maxLines: 2,
      balance: true,
    })
    expect(result.lines).toHaveLength(2)
    expect(result.lines[1]).toMatch(/…$/)
    expect(measureTextWidth(result.lines[1]!, fontSize)).toBeLessThanOrEqual(maxWidth)
    expect(result.width).toBeLessThanOrEqual(maxWidth)
  })

  it('uses an ellipsis alone when the last kept line is empty', () => {
    expect(wrapText('Line one\n\nLine three', { font, maxWidth: 200, lineHeight, maxLines: 2 }).lines).toEqual([
      'Line one',
      '…',
    ])
  })

  it('falls back to an ellipsis when maxWidth cannot fit even one character', () => {
    expect(wrapText('Word one two', { font, maxWidth: 5, lineHeight, maxLines: 1 }).lines).toEqual(['…'])
  })

  it('does not duplicate an existing trailing ellipsis', () => {
    expect(wrapText('Line one\nWait…\nLine three', { font, maxWidth: 200, lineHeight, maxLines: 2 }).lines).toEqual([
      'Line one',
      'Wait…',
    ])
  })
})
