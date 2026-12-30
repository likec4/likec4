// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

/** Corner of the exported image the notation panel is aligned to. */
export const NotationPositions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const
export type NotationPosition = typeof NotationPositions[number]
export const DEFAULT_NOTATION_POSITION: NotationPosition = 'bottom-right'

/** How notation entries are labelled. */
export const NotationTexts = ['short', 'full', 'kind'] as const
export type NotationText = typeof NotationTexts[number]
export const DEFAULT_NOTATION_TEXT: NotationText = 'short'

/** Image written by one capture. A session accepts either format on any request. */
export const ImageFormats = ['png', 'jpeg'] as const
export type ImageFormat = typeof ImageFormats[number]

/**
 * One capture requested by `likec4 export png --session` (one JSON line on stdin).
 * The CLI server and this client share the type. `format` chooses PNG or JPEG for
 * this capture; the same process serves both.
 */
export type ExportSessionRequest = {
  id: string
  viewId: string
  theme: 'light' | 'dark'
  format: ImageFormat
  /** JPEG quality from 1 to 100. Ignored for PNG. Defaults to 80 when omitted. */
  quality?: number | undefined
  /** Layout of a dynamic view: sequence or diagram. Defaults to the `variant` of the view when omitted. */
  sequence?: boolean | undefined
  notation: boolean
  notationPosition: NotationPosition
  notationText: NotationText
  description: boolean
}

/** A request the CLI rejected while parsing. `id` is empty when the line had no id. */
export class ExportSessionRequestError extends Error {
  readonly id: string

  constructor(id: string, message: string) {
    super(message)
    this.id = id
  }
}

export type ExportSessionMessage =
  | { type: 'ready' }
  | { type: 'result'; id: string; ok: true; imageBase64: string }
  | { type: 'result'; id: string; ok: false; error: string }

export function encodeExportSessionMessage(message: ExportSessionMessage): string {
  return JSON.stringify(message)
}

/**
 * Parses one stdin line. Throws when the line is not a capture request.
 * The error keeps a validated id so the sender can match it to the request.
 */
export function parseExportSessionRequest(line: string): ExportSessionRequest {
  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    throw new ExportSessionRequestError('', 'Export session request is not JSON')
  }
  if (!isRecord(parsed)) {
    throw new ExportSessionRequestError('', 'Export session request must be an object')
  }
  const id = typeof parsed['id'] === 'string' ? parsed['id'] : ''
  const viewId = parsed['viewId']
  if (id.length === 0) {
    throw new ExportSessionRequestError('', 'Export session request is missing id')
  }
  if (typeof viewId !== 'string' || viewId.length === 0) {
    throw new ExportSessionRequestError(id, 'Export session request is missing viewId')
  }
  const theme = parsed['theme']
  if (theme !== undefined && theme !== 'light' && theme !== 'dark') {
    throw new ExportSessionRequestError(id, 'Export session request theme must be "light" or "dark"')
  }
  const notationPosition = parsed['notationPosition']
  if (notationPosition !== undefined && !isNotationPosition(notationPosition)) {
    throw new ExportSessionRequestError(id, 'Export session request has an unknown notationPosition')
  }
  const notationText = parsed['notationText']
  if (notationText !== undefined && !isNotationText(notationText)) {
    throw new ExportSessionRequestError(id, 'Export session request has an unknown notationText')
  }
  const format = parsed['format']
  if (format !== undefined && !isImageFormat(format)) {
    throw new ExportSessionRequestError(id, 'Export session request format must be "png" or "jpeg"')
  }
  const quality = readQuality(parsed['quality'], id)
  return {
    id,
    viewId,
    theme: theme === 'dark' ? 'dark' : 'light',
    format: format === 'jpeg' ? 'jpeg' : 'png',
    ...(quality !== undefined ? { quality } : {}),
    sequence: optionalBoolean(parsed['sequence'], 'sequence', id),
    notation: requiredBoolean(parsed['notation'], 'notation', id),
    notationPosition: isNotationPosition(notationPosition) ? notationPosition : DEFAULT_NOTATION_POSITION,
    notationText: isNotationText(notationText) ? notationText : DEFAULT_NOTATION_TEXT,
    description: requiredBoolean(parsed['description'], 'description', id),
  }
}

/** Omitted flags default to false. A supplied value must be a boolean. */
function requiredBoolean(value: unknown, name: string, id: string): boolean {
  return optionalBoolean(value, name, id) ?? false
}

function optionalBoolean(value: unknown, name: string, id: string): boolean | undefined {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new ExportSessionRequestError(id, `Export session request ${name} must be a boolean`)
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Omitted quality uses the JPEG default. A supplied value is an integer from 1 to 100. */
function readQuality(value: unknown, id: string): number | undefined {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 100) {
    throw new ExportSessionRequestError(id, 'Export session request quality must be an integer from 1 to 100')
  }
  return value
}

function isImageFormat(value: unknown): value is ImageFormat {
  return typeof value === 'string' && ImageFormats.some(format => format === value)
}

function isNotationPosition(value: unknown): value is NotationPosition {
  return typeof value === 'string' && NotationPositions.some(position => position === value)
}

function isNotationText(value: unknown): value is NotationText {
  return typeof value === 'string' && NotationTexts.some(text => text === value)
}
