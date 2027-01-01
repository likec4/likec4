// SPDX-License-Identifier: MIT

import { describe, it } from 'vitest'
import { cleanCliOutput } from './cleanCliOutput'

const help = `likec4 export png [path]

export views to PNG

\u001B[1mOptions:\u001B[22m
  -t, --timeout  timeout  [number]

\u001B[1mExamples:\u001B[22m
  \u001B[32mlikec4 export png\u001B[39m
    \u001B[90mSearch for likec4 files\u001B[39m

`

describe('cleanCliOutput', () => {
  it('removes the help and the colors, keeps the log and the error', ({ expect }) => {
    expect(cleanCliOutput(`\u001B[32mINFO\u001B[0m start\n${help}Error: no browser\n    at launch`))
      .toBe('INFO start\nError: no browser\n    at launch')
  })

  it('keeps the prefix before the help', ({ expect }) => {
    expect(cleanCliOutput(`likec4 export png failed: ${help}Error: no browser`))
      .toBe('likec4 export png failed: Error: no browser')
  })

  it('does not change a message without the help', ({ expect }) => {
    expect(cleanCliOutput('likec4 export png failed: timed out after 180s'))
      .toBe('likec4 export png failed: timed out after 180s')
  })
})
