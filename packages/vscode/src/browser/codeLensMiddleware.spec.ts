// SPDX-License-Identifier: MIT

import type { CancellationToken, CodeLens, TextDocument } from 'vscode'
import { it } from 'vitest'
import { codeLensMiddleware } from './codeLensMiddleware'

it('codeLensMiddleware hides PNG lenses', async ({ expect }) => {
  const lenses = ['likec4.open-preview', 'likec4.save-as-png', 'likec4.preview-context-copy-as-png']
    .map(command => ({ command: { command, title: command } }) as CodeLens)
  const result = await codeLensMiddleware.provideCodeLenses!(
    {} as TextDocument,
    {} as CancellationToken,
    () => lenses,
  )
  expect(result?.map(l => l.command?.command)).toEqual(['likec4.open-preview'])
})
