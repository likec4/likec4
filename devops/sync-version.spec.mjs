import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const likec4ops = fileURLToPath(new URL('./likec4ops.ts', import.meta.url))

describe('likec4ops sync-version', () => {
  let workspace

  const write = (file, content) => {
    const target = join(workspace, file)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  const writePackage = (dir, pkg) => write(join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')
  const read = (file) => readFileSync(join(workspace, file), 'utf8')
  const syncVersion = (dir = '.') =>
    execFileSync(process.execPath, [likec4ops, 'sync-version'], {
      cwd: join(workspace, dir),
      encoding: 'utf8',
    })

  beforeEach(() => {
    workspace = realpathSync(mkdtempSync(join(tmpdir(), 'likec4-sync-version-')))
    write('pnpm-workspace.yaml', 'packages:\n  - packages/*\n')
    // `pnpm ls` in the workspace root lists dependencies of the root package before the root itself
    writePackage('.', {
      name: 'root',
      version: '1.0.0',
      private: true,
      devDependencies: { '@likec4/tsconfig': 'workspace:*' },
    })
    writePackage('packages/tsconfig', { name: '@likec4/tsconfig', version: '1.0.1' })
    writePackage('packages/likec4', {
      name: 'likec4',
      version: '1.0.1',
      devDependencies: { '@likec4/tsconfig': 'workspace:*' },
    })
    writePackage('packages/other', { name: 'other', version: '0.5.0' })
  })

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true })
  })

  it('updates the workspace root, when other packages are already in sync', () => {
    const before = read('package.json')
    syncVersion()
    assert.equal(read('package.json'), before.replace('1.0.0', '1.0.1'))
  })

  it('updates only the package from the working directory', () => {
    const root = read('package.json')
    syncVersion('packages/other')
    assert.equal(JSON.parse(read('packages/other/package.json')).version, '1.0.1')
    assert.equal(read('package.json'), root)
  })
})
