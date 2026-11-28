// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

export type {
  ExportSessionMessage,
  ExportSessionRequest,
  NotationPosition,
  NotationText,
} from './png/protocol'
export {
  DEFAULT_NOTATION_POSITION,
  DEFAULT_NOTATION_TEXT,
  encodeExportSessionMessage,
  ExportSessionRequestError,
  parseExportSessionRequest,
} from './png/protocol'
export type {
  LikeC4Command,
  PngCapture,
  PngExportClient,
  PngExportClientDeps,
  PngExportIdentity,
  PngExportProcess,
  PngExportResult,
} from './png/session'
export {
  createPngExportSessions,
  isUnknownSessionFlag,
  UnsupportedExportSessionError,
} from './png/session'
export type {
  ResolvedLikec4Cli,
  ResolveLikec4CliParams,
} from './resolveLikec4Cli'
export {
  describeLikec4Cli,
  isLikec4CliInstalled,
  resolveInstallCommands,
  resolveLikec4Cli,
  resolveNodeBinary,
} from './resolveLikec4Cli'
