// SPDX-License-Identifier: MIT

import type { Middleware } from 'vscode-languageclient/browser'
import { commands } from '../meta'

const pngCommands: readonly string[] = [commands.saveAsPng, commands.previewContextCopyAsPng]

/**
 * Hides the lenses that save and copy PNG: the export runs the CLI, and the browser cannot.
 * The language server does not know it, and offers them always.
 */
export const codeLensMiddleware: Pick<Middleware, 'provideCodeLenses'> = {
  provideCodeLenses: async (document, token, next) => {
    const lenses = await next(document, token)
    return lenses?.filter(lens => !pngCommands.includes(lens.command?.command ?? ''))
  },
}
