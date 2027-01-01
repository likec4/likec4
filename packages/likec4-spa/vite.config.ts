import { execSync } from 'child_process'
import { resolve } from 'path'
import { codeSplittingGroup } from '@likec4/devops/tsdown'
import postcssPanda from '@pandacss/dev/postcss'
import { tanstackRouter } from '@tanstack/router-vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { $, fs } from 'zx'
import packageJson from './package.json' with { type: 'json' }

$.quiet = false
$.verbose = true
$.preferLocal = true
$.env = {
  ...$.env,
  NODE_ENV: 'production',
}
const externals = Object
  .keys({
    ...packageJson.dependencies,
  })

export default defineConfig({
  mode: 'production',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  css: {
    transformer: 'postcss',
    postcss: {
      plugins: [
        postcssPanda() as any,
      ],
    },
  },
  resolve: {
    tsconfigPaths: false,
    mainFields: ['module', 'main'],
    conditions: ['sources', 'module', 'import', 'default'],
    alias: {
      '@likec4/styles': 'likec4/styles',
      '@likec4/core': 'likec4/core',
      '@likec4/vite-plugin/internal': 'likec4/vite-plugin/internal',
      '@likec4/diagram/custom': 'likec4/react',
      '@likec4/diagram': 'likec4/react',
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'src',
    minify: false,
    target: 'esnext',
    assetsInlineLimit: 10_000_000,
    // cssMinify: 'esbuild',
    cssCodeSplit: true,
    lib: {
      entry: {
        'src/aichat/index': 'src/aichat/index.tsx',
        'src/main': 'src/main.tsx',
        'codegen/react': 'codegen/react.tsx',
        'codegen/webcomponent': 'codegen/webcomponent.tsx',
        'src/style': 'src/style.css',
        'src/fonts': 'src/fonts.css',
      },
      formats: ['es'],
    },
    rolldownOptions: {
      platform: 'browser',
      checks: {
        bundlerTimings: false,
      },
      treeshake: {
        moduleSideEffects: 'no-external',
      },
      output: {
        entryFileNames: '[name].mjs',
        chunkFileNames: 'src/chunks/[name].mjs',
        assetFileNames: '[name].[ext]',
        codeSplitting: {
          groups: [
            codeSplittingGroup(/@tabler/, '@tabler-icons', { priority: 10, minShareCount: 1 }),
            codeSplittingGroup(/node_modules\/@tanstack\/ai/, '@tanstack/ai', { priority: 10, minShareCount: 1 }),
            codeSplittingGroup(/node_modules\/@tanstack/, '@tanstack', { priority: 9, minShareCount: 1 }),
            codeSplittingGroup(/html-to-image/, 'html-to-image', { priority: 7, minShareCount: 1 }),
            codeSplittingGroup(/node_modules/, 'vendor', { priority: 6, minShareCount: 1 }),
          ],
        },
      },
      external: [
        ...externals.map((dep) => new RegExp(`^${dep}(\\/.*)?$`)),
        /^likec4(:|\/).+$/,
      ],
    },
  },
  plugins: [
    tanstackRouter({
      autoCodeSplitting: true,
      codeSplittingOptions: {
        // The error and not-found components are in the entry chunk anyway (`__root.tsx`, `router.tsx`),
        // by default each route gets extra chunks that only re-export them
        defaultBehavior: [['component']],
      },
    }),
    react({
      compiler: true,
      exclude: [/\.d\.[cm]?ts$/],
    }),
    {
      name: 'likec4-spa',
      buildStart: {
        order: 'pre',
        handler() {
          this.info('Generating Panda CSS files...')
          execSync('pnpm pandacss codegen', {
            stdio: 'inherit',
            env: {
              ...process.env,
              NODE_ENV: 'production',
            },
            cwd: process.cwd(),
          })
        },
      },
      writeBundle(opts) {
        const indexDist = resolve(opts.dir!, 'index.html')
        fs.copyFileSync('index.html', indexDist)
        this.info(`Copied index.html to ${indexDist}`)
      },
    },
  ],
})
