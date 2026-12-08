import * as vscode from 'vscode'
export const languageId = 'likec4'
export const extensionName = 'likec4'
export const extensionTitle = 'LikeC4'

export const fileExtensions = ['.c4', '.likec4', '.like-c4'] as const

export const globPattern = '**/?*.{c4,likec4,like-c4}'

export const configGlobPattern =
  '**/{.likec4rc,.likec4.config.json,likec4.config.json,likec4.config.js,likec4.config.cjs,likec4.config.mjs,likec4.config.ts,likec4.config.cts,likec4.config.mts}'

export const workspaceExcludeGlob = '**/{node_modules,.git}/**'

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
