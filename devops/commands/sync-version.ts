import type { PackageJson } from 'type-fest'
import { defineCommand } from 'citty'
import { $, chalk, echo, fs, path } from 'zx'

type PnpmPackage = {
  path: string
  name: string
  version: string
}

export default defineCommand({
  meta: {
    name: 'sync-version',
    description: 'Sync version of current package (from working directory) with likec4 package',
  },
  args: {
    // cwd: {
    //   type: 'string',
    //   description: 'change working directory',
    //   required: false,
    // },
  },
  async run() {
    process.env.FORCE_COLOR = '1'
    $.preferLocal = true

    $.cwd = process.cwd()

    // Read package.json directly: in the workspace root `pnpm ls` lists all workspace packages,
    // and the first one is not the root package
    const packageJsonPath = path.resolve('package.json')
    const currentPkg: PackageJson = await fs.readJson(packageJsonPath)

    // Read likec4 package info
    const [likec4Pkg] = await $`pnpm ls -P --json --filter=likec4`.json<[PnpmPackage]>()

    if (currentPkg.name === likec4Pkg.name) {
      echo(chalk.red('Current package is likec4 itself, cannot sync version'))
      process.exit(1)
    }

    echo(chalk.green('likec4 version:') + ` ${likec4Pkg.version}`)
    echo(chalk.green(`current:`) + ` ${currentPkg.name}@${currentPkg.version}`)

    if (currentPkg.version === likec4Pkg.version) {
      echo(chalk.yellow('Versions are already in sync'))
      return process.exit(0)
    }

    currentPkg.version = likec4Pkg.version
    await fs.writeJson(packageJsonPath, currentPkg, { spaces: 2 })

    echo(chalk.green('✅ version updated to') + ` ${likec4Pkg.version}`)
  },
})
