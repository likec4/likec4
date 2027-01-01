import type { Rolldown } from 'tsdown'
import { existsSync, readdirSync } from 'node:fs'
import { copyFile, cp, mkdir, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { codeSplittingGroup, defineConfig, outputOptions } from '@likec4/devops/tsdown'
import nodePolyfills from '@rolldown/plugin-node-polyfills'
import { $, fs } from 'zx'

$.verbose = true

async function emptyDir(dir: string) {
  if (!existsSync(dir)) {
    return
  }
  console.info('Cleaning: %s', dir)
  for (const file of readdirSync(dir)) {
    await rm(resolve(dir, file), { recursive: true, force: true })
  }
}

export default defineConfig([
  {
    entry: {
      'index': './src/vite-plugin/internal.ts',
    },
    outDir: './dist/vite-plugin/internal',
    dts: {
      generator: 'tsrs',
    },
    // Share a single copy of core with the main build
    deps: {
      onlyBundle: false,
      neverBundle: [
        /^likec4\/core/,
        /^likec4\/react/,
      ],
      dts: {
        neverBundle: [
          /^likec4\/react/,
          /^@likec4\/language(.*)?$/,
        ],
      },
    },
    plugins: [aliasCore()],
  },
  {
    // Bundled @likec4/core, exposed as `likec4/core/*`.
    // Built for any platform (browser, node), same as @likec4/core itself
    entry: {
      'index': './src/core/index.ts',
      'builder': './src/core/builder.ts',
      'geometry': './src/core/geometry.ts',
      'compute-view': './src/core/compute-view.ts',
      'model': './src/core/model.ts',
      'styles': './src/core/styles.ts',
      'types': './src/core/types.ts',
      'utils': './src/core/utils.ts',
    },
    outDir: './dist/core',
    platform: 'neutral',
    target: false,
    nodeProtocol: 'strip',
    dts: {
      generator: 'tsrs',
    },
    outputOptions: outputOptions({
      codeSplitting: {
        groups: [
          codeSplittingGroup(/node_modules\/mdast/, 'libs/mdast'),
          codeSplittingGroup(/node_modules\/remark/, 'libs/remark'),
          // `markdownToHtml` with the highlighter of code blocks. Exported from `utils`, but browsers load it
          // on demand (see `loadMarkdownToHtml`): in its own file the app can split it out.
          // Not recursive, rich texts need most of the dependencies without it too
          codeSplittingGroup(
            /markdown\/to-html\.ts$|node_modules\/(?:refractor|rehype-prism-plus|hastscript|parse-entities)\//,
            'markdown-to-html',
            { includeDependenciesRecursively: false },
          ),
        ],
      },
    }),
    plugins: [nodePolyfills()],
  },
  {
    // Bundled @likec4/layouts, exposed as `likec4/layouts`.
    // Shares the core with the other builds
    entry: {
      'index': './src/layouts/index.ts',
      'ai': './src/layouts/ai.ts',
      'sequence': './src/layouts/sequence.ts',
    },
    outDir: './dist/layouts',
    platform: 'neutral',
    target: false,
    // graphology needs `events`
    nodeProtocol: 'strip',
    dts: {
      generator: 'tsrs',
    },
    deps: {
      onlyBundle: false,
      neverBundle: [
        '@likec4/log',
        /^likec4\/core/,
      ],
    },
    plugins: [aliasCore(), nodePolyfills()],
  },
  {
    entry: [
      'src/vite-plugin/index.ts',
      'src/config/index.ts',
      'src/model/builder.ts',
      'src/model/index.ts',
      'src/cli/index.ts',
      'src/generators/likec4.ts',
      'src/index.ts',
    ],
    platform: 'node',
    nodeProtocol: true,
    dts: {
      generator: 'tsrs',
    },
    // @likec4/core is built separately (see below), share a single copy of it
    deps: {
      onlyBundle: false,
      alwaysBundle: ['@likec4/cli-services'],
      neverBundle: [
        '@likec4/log',
        /^likec4\/core/,
        /^likec4\/layouts/,
      ],
      resolveDepSubpath: true,
      dts: {
        alwaysBundle: ['@likec4/cli-services'],
      },
    },
    plugins: [aliasCore(), aliasLayouts()],
    hooks: {
      'build:done': async ({ options: { logger } }) => {
        // Workaround for handling @likec4/core imports correctly in d.ts files
        const generatorsDts = fs.globSync(['dist/**/*.d.mts', '!dist/core/**'])
        for (const file of generatorsDts) {
          const content = fs.readFileSync(file, 'utf-8')
          if (!content.includes('@likec4/core')) {
            continue
          }
          logger.info(`Updating imports in ${file} (replace @likec4/core with likec4/core)`)
          const updated = content.replaceAll('@likec4/core', 'likec4/core')
          fs.writeFileSync(file, updated)
        }

        logger.info('\n----- Shipping panda ------\n')
        await emptyDir('./styles')
        await $({
          preferLocal: true,
          stdio: 'inherit',
          cwd: process.cwd(),
        })`pnpm pandacss codegen`

        logger.info('\n----- Copy artifacts ------\n')

        await mkdir('./config', { recursive: true })
        await copyFile('../config/schema.json', './config/schema.json')

        await copyVitePluginModules()
        logger.success('Copied vite-plugin-modules.d.ts\n')

        await copyReact()
        logger.success('Copied @likec4/react\n')

        await bundleApp()
        logger.success('Bundled likec4-spa\n')

        await copyMcpAppAssets()
        logger.success('Copied mcp-app assets\n')

        await copySkills()
        logger.success('Copied skills\n')
      },
    },
  },
])

/**
 * Rewrites `@likec4/core/*` to the external `likec4/core/*`, the entries of the core build.
 */
function aliasCore(): Rolldown.Plugin {
  return {
    name: 'likec4:alias-core',
    resolveId: {
      filter: { id: /^@likec4\/core(\/.*)?$/ },
      handler: (id: string) => ({ id: id.replace('@likec4/core', 'likec4/core'), external: true }),
    },
  }
}

/**
 * Rewrites `@likec4/layouts/*` to the external `likec4/layouts`, the entry of the layouts build.
 * (except @likec4/layouts/graphviz/binary)
 */
function aliasLayouts(): Rolldown.Plugin {
  return {
    name: 'likec4:alias-layouts',
    resolveId: {
      filter: { id: /^@likec4\/layouts(\/(ai|sequence))?$/ },
      handler: (id: string) => ({ id: id.replace('@likec4/layouts', 'likec4/layouts'), external: true }),
    },
  }
}

async function copyVitePluginModules() {
  const vitePluginModulesPath = fileURLToPath(import.meta.resolve('@likec4/vite-plugin/modules'))
  if (!existsSync(vitePluginModulesPath)) {
    throw new Error(`vite-plugin modules not found: ${vitePluginModulesPath}`)
  }
  console.info('Copy vite-plugin-modules from %s', vitePluginModulesPath)
  await copyFile(vitePluginModulesPath, './vite-plugin-modules.d.ts')
}

async function copyReact() {
  const from = resolve('../react/dist/')
  if (!existsSync(from)) {
    throw new Error(`@likec4/react/dist/ not found: ${from}`)
  }
  const to = resolve('./react/')

  await emptyDir(to)
  await mkdir(to, { recursive: true })

  console.info(`Copy @likec4/react`)
  console.info(`  from: ${from}`)
  console.info(`  to: ${to}`)

  await fs.copy(from, to)
}

async function bundleApp() {
  const from = resolve('../likec4-spa/dist/')
  if (!existsSync(from)) {
    throw new Error(`likec4 spa not found: ${from}`)
  }
  const to = resolve('__app__')

  await emptyDir(to)
  await mkdir(to, { recursive: true })

  console.info(`Copy @likec4/spa`)
  console.info(`  from: ${from}`)
  console.info(`  to: ${to}`)

  await fs.copy(from, to)
}

async function copyMcpAppAssets() {
  const from = resolve('../mcp/dist/app/')
  if (!existsSync(from)) {
    throw new Error(`@likec4/mcp dist/app not found: ${from}`)
  }
  const to = resolve('./dist/app/')

  await mkdir(to, { recursive: true })

  console.info(`Copy @likec4/mcp app assets`)
  console.info(`  from: ${from}`)
  console.info(`  to: ${to}`)

  await fs.copy(from, to)
}

async function copySkills() {
  const skillsDir = resolve('../../skills')
  if (!existsSync(skillsDir)) {
    throw new Error(`skills dir not found: ${skillsDir}`)
  }
  console.info('Copy SKILLs: %s', skillsDir)
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      console.info('  - %s', entry.name)
      await cp(resolve(skillsDir, entry.name), resolve('skills', entry.name), { recursive: true })
    }
  }
}
