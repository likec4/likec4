// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

import {
  type NotationPosition,
  type NotationText,
  DEFAULT_NOTATION_POSITION,
  DEFAULT_NOTATION_TEXT,
  NotationPositions,
  NotationTexts,
} from './takeScreenshot'

/**
 * One capture requested by the PNG export session (one JSON line on stdin).
 * The VS Code extension speaks the same shape; keep the two in sync.
 */
export type ExportSessionRequest = {
  id: string
  viewId: string
  theme: 'light' | 'dark'
  sequence: boolean
  notation: boolean
  notationPosition: NotationPosition
  notationText: NotationText
  description: boolean
}

export type ExportSessionMessage =
  | { type: 'ready' }
  | { type: 'result'; id: string; ok: true; pngBase64: string }
  | { type: 'result'; id: string; ok: false; error: string }

export function encodeExportSessionMessage(message: ExportSessionMessage): string {
  return JSON.stringify(message)
}

/**
 * Parses one stdin line. Throws when the line is not a capture request.
 */
export function parseExportSessionRequest(line: string): ExportSessionRequest {
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    throw new Error('Export session request is not JSON')
  }
  if (!isRecord(parsed)) {
    throw new Error('Export session request must be an object')
  }
  const id = parsed['id']
  const viewId = parsed['viewId']
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('Export session request is missing id')
  }
  if (typeof viewId !== 'string' || viewId.length === 0) {
    throw new Error('Export session request is missing viewId')
  }
  const theme = parsed['theme']
  if (theme !== undefined && theme !== 'light' && theme !== 'dark') {
    throw new Error('Export session request theme must be "light" or "dark"')
  }
  const notationPosition = parsed['notationPosition']
  if (notationPosition !== undefined && !isNotationPosition(notationPosition)) {
    throw new Error('Export session request has an unknown notationPosition')
  }
  const notationText = parsed['notationText']
  if (notationText !== undefined && !isNotationText(notationText)) {
    throw new Error('Export session request has an unknown notationText')
  }
  return {
    id,
    viewId,
    theme: theme === 'dark' ? 'dark' : 'light',
    sequence: parsed['sequence'] === true,
    notation: parsed['notation'] === true,
    notationPosition: isNotationPosition(notationPosition) ? notationPosition : DEFAULT_NOTATION_POSITION,
    notationText: isNotationText(notationText) ? notationText : DEFAULT_NOTATION_TEXT,
    description: parsed['description'] === true,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNotationPosition(value: unknown): value is NotationPosition {
  return typeof value === 'string' && NotationPositions.some(position => position === value)
}

function isNotationText(value: unknown): value is NotationText {
  return typeof value === 'string' && NotationTexts.some(text => text === value)
}
