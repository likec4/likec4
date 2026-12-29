import { readFileSync } from 'node:fs'
import { defineConfig } from 'oxlint'

type OxlintConfig = ReturnType<typeof defineConfig>
type Override = NonNullable<OxlintConfig['overrides']>[number]

/**
 * An import that is not allowed. `regex` and `group` are matched against the import as it is written,
 * so a relative import needs the leading `../`. Dynamic `import()` is not checked.
 */
export type RestrictedImport = {
  message: string
  /** `import type` is still allowed */
  allowTypeImports?: boolean
} & ({ regex: string } | { group: string[] })

/**
 * The root config is JSON with comments. `extends` of a TypeScript config takes objects only, not paths
 */
const rootConfig: OxlintConfig = JSON.parse(
  readFileSync(new URL('../.oxlintrc.json', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''),
)

const rootPaths = (() => {
  const rule = rootConfig.rules?.['no-restricted-imports']
  const options: unknown = Array.isArray(rule) ? rule[1] : undefined
  if (!options || typeof options !== 'object' || !('paths' in options) || !Array.isArray(options.paths)) {
    throw new Error('.oxlintrc.json must have "no-restricted-imports" with "paths"')
  }
  return options.paths
})()

/**
 * Forbids to import folders of the same package by a relative path.
 *
 * @param folders names of the folders, seen from the root of the sources
 */
export function noFolders(
  folders: ReadonlyArray<string>,
  message: string,
  options?: { allowTypeImports?: boolean },
): RestrictedImport {
  return {
    regex: `^(\\.\\./)+(${folders.join('|')})(/|$)`,
    message,
    ...options,
  }
}

/**
 * Files that export only components, the way React Fast Refresh keeps their state:
 * hooks, functions, constants and contexts go to `.ts` files.
 *
 * @param options.wrappers functions of the package that return a component, besides `styled` and those of React
 */
export function onlyComponents(
  files: string[],
  options?: { wrappers?: string[]; excludeFiles?: string[] },
): Override {
  return {
    files,
    excludeFiles: ['**/*.spec.tsx', ...(options?.excludeFiles ?? [])],
    rules: {
      'react/only-export-components': ['error', { customHOCs: ['styled', ...(options?.wrappers ?? [])] }],
    },
  }
}

/**
 * Forbids imports in the files. oxlint takes the options of the last override that matches a file and does not merge them,
 * so a zone lists everything that is not allowed in it. The restrictions of the root config are added here.
 */
export function zone(
  files: string[],
  restricted: ReadonlyArray<RestrictedImport>,
  options?: { excludeFiles?: string[] },
): Override {
  return {
    files,
    ...options,
    rules: {
      'no-restricted-imports': ['error', { paths: rootPaths, patterns: [...restricted] }],
    },
  }
}

/**
 * Config of a package: the root config and the zones of the package
 */
export function packageConfig(config: Pick<OxlintConfig, 'rules' | 'overrides'>): OxlintConfig {
  return defineConfig({
    extends: [rootConfig],
    ...config,
  })
}
