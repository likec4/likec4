// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { Argv } from 'yargs'
import { resolve } from 'node:path'
import { invariant } from '@likec4/core'
import k from 'tinyrainbow'
import { createLikeC4Logger } from '../../../logger'
import { ensurePlaywright, ensureReact } from '../../ensure-libs'
import { appConfig, cacheDir, customization, path, project, useDotBin, withoutDefault } from '../../options'
import {
  type ImageExportArgs,
  concurrencyOption,
  notationPanelOptions,
  resolveImageExportConfig,
  runExport,
} from '../image/runExport'

/** CLI entry: create logger and delegate to runExport with format=jpeg. */
export async function jpgHandler(args: ImageExportArgs): Promise<void> {
  const logger = createLikeC4Logger('c4:export')
  await runExport({ ...args, format: 'jpeg' }, logger)
}

const DEFAULT_JPEG_QUALITY = 80

/** Registers the `export jpg` subcommand with yargs. */
export function jpgCmd(yargs: Argv) {
  return yargs.command({
    command: 'jpg [path]',
    describe: 'export views to JPEG',
    builder: yargs =>
      yargs
        .positional('path', withoutDefault(path))
        .options({
          'app-config': appConfig,
          customization,
          'outdir': {
            alias: ['o', 'output'],
            type: 'string',
            desc: 'output directory for JPEG files; if not specified, images are saved next to sources',
            normalize: true,
            nargs: 1,
            coerce: resolve,
          },
          project,
          'quality': {
            alias: 'q',
            type: 'number',
            desc: 'JPEG quality (1-100)',
            default: DEFAULT_JPEG_QUALITY,
            nargs: 1,
          },
          'theme': {
            choices: ['light', 'dark'] as const,
            desc: 'color-scheme to use, defaults to light',
            conflicts: ['dark', 'light'],
            nargs: 1,
          },
          'dark': {
            type: 'boolean',
            desc: 'use dark theme, shortcut for --theme=dark',
            conflicts: ['theme', 'light'],
          },
          'light': {
            type: 'boolean',
            desc: 'use light theme, shortcut for --theme=light',
            conflicts: ['theme', 'dark'],
          },
          'use-dot': withoutDefault(useDotBin),
          'cache-dir': cacheDir,
          'seq': {
            alias: ['sequence'],
            type: 'boolean',
            desc:
              'use sequence layout for all dynamic views, --no-seq for diagram; defaults to the variant of each view',
          },
          'flat': {
            alias: ['flatten'],
            type: 'boolean',
            desc: 'flatten all images in outdir ignoring sources structure',
          },
          'filter': {
            alias: 'f',
            array: true,
            string: true,
            desc: 'include views with ids matching given patterns\nmultiple patterns are combined with OR',
          },
          'ignore': {
            boolean: true,
            alias: 'i',
            desc: 'continue if export fails for some views',
          },
          timeout: {
            type: 'number',
            alias: 't',
            desc: 'timeout for playwright (in seconds)',
            default: 15,
            nargs: 1,
          },
          'max-attempts': {
            type: 'number',
            desc: 'max attempts to export failing view, 1 means no retry',
            default: 3,
            nargs: 1,
          },
          ...concurrencyOption,
          'server-url': {
            type: 'string',
            desc: 'use this url instead of starting new likec4 server',
            nargs: 1,
          },
          'chromium-sandbox': {
            boolean: true,
            desc: 'enable chromium sandbox (see Playwright docs)',
            default: false,
          },
          'notation': {
            boolean: true,
            desc: 'include view notation in exported JPEG files',
            default: false,
          },
          ...notationPanelOptions,
          'description': {
            boolean: true,
            desc: 'include view description in exported JPEG files',
            default: false,
          },
        })
        .epilog(`${k.bold('Examples:')}
  ${k.green('$0 export jpg')}
    ${k.gray('Search for likec4 files in current directory and output JPEG next to sources')}

  ${k.green('$0 export jpg --theme dark -o ./jpg src/likec4')}
    ${k.gray('Search for likec4 files in src/likec4 and output JPEG with dark theme to jpg folder')}

  ${k.green('$0 export jpg --quality 90 -o ./jpg src/likec4')}
    ${k.gray('Export JPEG with 90% quality')}

  ${k.green('$0 export jpg -f "team1*" -f "team2*" --flat -o ./jpg src/likec4')}
    ${k.gray('Export views matching team1* or team2* only')}
`),
    handler: async args => {
      invariant(args.quality >= 1 && args.quality <= 100, 'quality must be between 1 and 100')
      invariant(args.timeout >= 1, 'timeout must be >= 1')
      invariant(args['max-attempts'] >= 1, 'max-attempts must be >= 1')
      invariant(Number.isInteger(args.concurrency) && args.concurrency >= 1, 'concurrency must be a positive integer')
      await ensureReact()
      await ensurePlaywright()
      const theme = args.theme ?? (args.dark ? 'dark' : 'light')
      await jpgHandler(
        {
          ...await resolveImageExportConfig(args, createLikeC4Logger('c4:export')),
          output: args.outdir,
          cacheDir: args['cache-dir'],
          project: args.project,
          timeoutMs: args.timeout * 1000,
          maxAttempts: args['max-attempts'],
          concurrency: args.concurrency,
          ignore: args.ignore === true,
          outputType: args.flat ? 'flat' : 'relative',
          serverUrl: args['server-url'],
          theme,
          filter: args.filter,
          sequence: args.seq,
          chromiumSandbox: args['chromium-sandbox'],
          format: 'jpeg',
          quality: args.quality,
          notation: args.notation,
          notationPosition: args['notation-position'],
          notationText: args['notation-text'],
          description: args.description,
        } satisfies ImageExportArgs,
      )
    },
  })
}
