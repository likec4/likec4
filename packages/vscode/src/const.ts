import * as vscode from 'vscode'
export const languageId = 'likec4'
export const extensionName = 'likec4'
export const extensionTitle = 'LikeC4'

export const fileExtensions = ['.c4', '.likec4', '.like-c4'] as const

export const globPattern = '**/?*.{c4,likec4,like-c4}'

/**
 * Language id of Markdown documents.
 * Markdown dynamic views (`*.c4.md`) keep this language id,
 * so the built-in Markdown preview and other markdown extensions keep working.
 */
export const markdownLanguageId = 'markdown'

/**
 * File name suffix of Markdown dynamic views (experiment)
 */
export const markdownViewSuffix = '.c4.md'

/**
 * The glob pattern used to find Markdown dynamic views (`*.c4.md`)
 */
export const markdownViewGlobPattern = `**/?*${markdownViewSuffix}`

export const isWebUi = () => vscode.env.uiKind === vscode.UIKind.Web
export const isVirtual = () => vscode.workspace.workspaceFolders?.every(f => f.uri.scheme !== 'file') || false

export const hasAI = !!vscode.lm?.selectChatModels

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV?: string | undefined
    }
  }
}

// Replaced by esbuild define
export const isProd = process.env.NODE_ENV === 'production'
export const isDev = process.env.NODE_ENV !== 'production'
