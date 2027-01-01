import { existsSync, readdirSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stubBrotli } from '@likec4/devops/tsdown'
import nodeModulesPolyfillPlugin from '@rolldown/plugin-node-polyfills'
import { isProduction } from 'std-env'
import { type UserConfig, defineConfig } from 'tsdown'
import { fs } from 'zx'

const isDev = !isProduction

const shared = {
  clean: true,
  env: {
    NODE_ENV: isProduction ? 'production' : 'development',
  },
  minify: isProduction ?
    {
      compress: true,
      mangle: {
        keepNames: true,
      },
    } :
    false,
  dts: false,
  deps: {
    neverBundle: ['vscode'],
  },
  plugins: [
    stubBrotli(),
  ],
} satisfies UserConfig

export default defineConfig([
  {
    ...shared,
    outDir: 'dist/node',
    entry: 'src/node/extension.ts',
    format: 'cjs',
    nodeProtocol: true,
    target: false,
    sourcemap: isDev,
    inputOptions: {
      resolve: {
        conditionNames: ['sources', 'node', 'import', 'default'],
      },
    },
  },
  {
    ...shared,
    outDir: 'dist/node',
    entry: [
      'src/node/language-server.ts',
      'src/node/mcp-server.ts',
    ],
    nodeProtocol: true,
    format: 'esm',
    target: false,
    sourcemap: isDev,
    inputOptions: {
      resolve: {
        conditionNames: ['sources', 'node', 'import', 'default'],
      },
      onLog(level, log, defaultHandler) {
        if (log.code === 'MODULE_LEVEL_DIRECTIVE') {
          return // Ignore module level directive warnings
        }
        defaultHandler(level, log) // otherwise, just print the log
      },
    },
    hooks: {
      async 'build:done'() {
        await copySchema()
        await copySkills()
        await copyPreview()
        await copyMcpApp()
      },
    },
  },
  {
    ...shared,
    outDir: 'dist/browser',
    entry: 'src/browser/extension.ts',
    format: 'cjs',
    target: false,
    inputOptions: {
      // The `cjs` format always targets Node.js, so `platform: 'browser'` must be set here
      platform: 'browser',
      resolve: {
        conditionNames: ['production', 'sources', 'worker', 'browser', 'import'],
      },
    },
    plugins: [
      stubBrotli(),
      nodeModulesPolyfillPlugin(),
    ],
  },
  {
    ...shared,
    outDir: 'dist/browser',
    entry: 'src/browser/language-server-worker.ts',
    target: false,
    format: 'iife',
    platform: 'browser',
    inputOptions: {
      resolve: {
        conditionNames: ['worker', 'browser', 'import'],
      },
    },
    plugins: [
      stubBrotli(),
      nodeModulesPolyfillPlugin(),
    ],
  },
])

async function copySchema() {
  const schema = fileURLToPath(import.meta.resolve('@likec4/config/schema.json', import.meta.url))
  if (!existsSync(schema)) {
    throw new Error(`config schema not found: ${schema}`)
  }
  console.info('Copy config schema: %s', schema)
  await cp(schema, './data/config.schema.json')
}

function emptyDir(dir: string) {
  console.info('Cleaning: %s', dir)
  fs.emptyDirSync(dir)
}

// Each skill is listed in `chatSkills` of `package.json`
async function copySkills() {
  const skillsDir = resolve('../../skills')
  if (!existsSync(skillsDir)) {
    throw new Error(`skills dir not found: ${skillsDir}`)
  }
  console.info('Copy SKILLs: %s', skillsDir)
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      console.info('  - %s', entry.name)
      await cp(resolve(skillsDir, entry.name), resolve('data/skills', entry.name), { recursive: true })
    }
  }
}

async function copyPreview(): Promise<void> {
  const vscodePreview = resolve('../vscode-preview/dist/')
  if (!existsSync(vscodePreview)) {
    throw new Error(`vscode-preview dist not found: ${vscodePreview}`)
  }
  console.info('Copy vscode preview from %s', vscodePreview)

  emptyDir('dist/preview')
  await cp(
    vscodePreview,
    'dist/preview',
    { recursive: true },
  )
}

async function copyMcpApp(): Promise<void> {
  const mcpApp = resolve('../mcp/dist/app')
  if (!existsSync(mcpApp)) {
    throw new Error(`mcp-app dist not found: ${mcpApp}`)
  }
  console.info('Copy mcp app from %s', mcpApp)

  emptyDir('dist/node/app')
  await cp(
    mcpApp,
    'dist/node/app',
    { recursive: true },
  )
}
