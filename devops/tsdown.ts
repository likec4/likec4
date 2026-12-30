import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defu } from 'defu'
import { type UserConfig, defineConfig as tsdownDefineConfig, Rolldown } from 'tsdown'

export function defineConfig(config: UserConfig | UserConfig[]): UserConfig | UserConfig[] {
  const base = {
    entry: [
      'src/**/*.{ts,tsx}',
      '!**/*.d.ts',
      '!**/*.spec.{ts,tsx}',
    ],
    fixedExtension: true,
    cjsDefault: false,
    outputOptions: outputOptions(),
    minify: {
      mangle: {
        keepNames: true,
      },
    },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    env: {
      NODE_ENV: 'production',
    },
    nodeProtocol: true,
    inputOptions: {
      resolve: {
        mainFields: ['module', 'main'],
        conditionNames: ['sources', 'module', 'import', 'default'],
      },
      onLog(level, log, defaultHandler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE') {
          return // Ignore module level directive warnings
        }
        defaultHandler(level, log) // otherwise, just print the log
      },
    },
    deps: {
      onlyBundle: false,
    },
  } satisfies UserConfig

  const withBase = (cfg: UserConfig): UserConfig => ({
    ...base,
    ...cfg,
    ...(!cfg.platform && {
      platform: 'neutral',
      target: false,
    }),
    inputOptions: {
      ...base.inputOptions,
      ...cfg.inputOptions,
    },
    plugins: [
      stubBrotli(),
      copyUnicodeTrie(),
      cfg.plugins,
    ],
  })

  if (Array.isArray(config)) {
    return tsdownDefineConfig(config.map(withBase))
  }
  return tsdownDefineConfig(withBase(config))
}

const stubBrotliId = '\0likec4:stub-brotli'

/**
 * fontkit statically imports `brotli/decompress.js` (~490KB), but uses it only to decode WOFF2 fonts.
 * We embed TTF faces (see packages/layouts/scripts/generate-fonts.ts), so it is replaced with a stub.
 * fontkit 3 imports the named `decompress` export; older builds used the default export.
 */
export function stubBrotli(): Rolldown.Plugin {
  return {
    name: 'likec4:stub-brotli',
    resolveId: {
      filter: { id: /^brotli\/decompress(\.js)?$/ },
      handler: () => stubBrotliId,
    },
    load: {
      filter: { id: new RegExp(`^${stubBrotliId}$`) },
      handler: () =>
        `export function decompress() { throw new Error('WOFF2 fonts are not supported, brotli is stubbed') }
export default decompress`,
    },
  }
}

/**
 * fontkit 3 reads Unicode data through `unicode-properties`, which loads `data.trie`
 * from a URL beside the current module. Bundling rewrites that URL to the output chunk,
 * so the trie file has to be emitted next to every chunk that still contains the read.
 */
export function copyUnicodeTrie(): Rolldown.Plugin {
  return {
    name: 'likec4:copy-unicode-trie',
    generateBundle(_options, bundle) {
      const directories = new Set<string>()
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk' && output.code.includes('data.trie')) {
          directories.add(dirname(output.fileName))
        }
      }
      if (directories.size === 0) {
        return
      }

      const source = readFileSync(resolveUnicodeTrie())
      for (const directory of directories) {
        this.emitFile({
          type: 'asset',
          fileName: directory === '.' ? 'data.trie' : `${directory}/data.trie`,
          source,
        })
      }
    },
  }
}

function resolveUnicodeTrie(): string {
  const fromPackage = createRequire(join(process.cwd(), 'package.json'))
  const fontkitEntry = fromPackage.resolve('fontkit')
  return createRequire(fontkitEntry).resolve('unicode-properties/data.trie')
}

/**
 * Creates a code splitting group for node_modules
 */
export function nodeModulesCodeSplitting(
  opts?: Partial<Omit<Rolldown.CodeSplittingGroup, 'test' | 'name'>>,
): Rolldown.CodeSplittingGroup {
  return {
    test: /node_modules/,
    debugName: 'node_modules',
    name: (moduleId: string) => {
      const pkgName = moduleId.match(/.*\/node_modules\/(?<package>@[^/]+\/[^/]+|[^/]+)/)
        ?.groups?.['package']
      const isDts = /\.d\.[mc]?ts$/.test(moduleId)
      return `libs/${pkgName || 'common'}${isDts ? '.d' : ''}`
    },
    minShareCount: 2,
    minSize: 5 * 1024, /* 5KB */
    ...opts,
  }
}

/**
 * Creates a code splitting group for Rolldown
 *
 * @example
 * ```ts
 * outputOptions({
 *   codeSplitting: {
 *     groups: [
 *       codeSplittingGroup(/node_modules\/d3-/, 'libs/d3'),
 *       codeSplittingGroup(/node_modules\/@mantine/, 'libs/@mantine'),
 *       codeSplittingGroup(/node_modules\/@?nanostores/, 'libs/nanostores'),
 *     ],
 *   },
 * }),
 * ```
 */
export function codeSplittingGroup(
  test: RegExp,
  name: string,
  opts?: Partial<Omit<Rolldown.CodeSplittingGroup, 'test' | 'name'>>,
): Rolldown.CodeSplittingGroup {
  return {
    test,
    debugName: name,
    name: (moduleId: string) => {
      const isDts = /\.d\.[mc]?ts$/.test(moduleId)
      return `${name}${isDts ? '.d' : ''}`
    },
    priority: 10,
    ...opts,
  }
}

export function outputOptions(outputOptions?: Rolldown.OutputOptions): Rolldown.OutputOptions {
  return defu(
    outputOptions,
    {
      comments: {
        jsdoc: false,
        legal: false,
        annotation: true,
      },
      entryFileNames: '[name].mjs',
      chunkFileNames: 'chunks/[name].mjs',
      codeSplitting: {
        groups: [
          nodeModulesCodeSplitting({
            priority: 2,
          }),
        ],
      },
    } satisfies Rolldown.OutputOptions,
  )
}
