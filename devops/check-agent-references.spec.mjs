// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, it } from 'node:test'

const checker = path.join(import.meta.dirname, 'check-agent-references.mjs')
const tempRoots = []

afterEach(() => {
  while (tempRoots.length > 0) {
    rmSync(tempRoots.pop(), { recursive: true, force: true })
  }
})

function createFixture(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'likec4-agent-references-'))
  tempRoots.push(root)
  execFileSync('git', ['init', '--initial-branch=main'], { cwd: root, stdio: 'ignore' })
  const allFiles = {
    '.gitignore': 'dist/\n',
    'packages/core/src/index.ts': '',
    ...files,
  }
  for (const [relativePath, content] of Object.entries(allFiles)) {
    const file = path.join(root, relativePath)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  execFileSync('git', ['add', '.'], { cwd: root, stdio: 'ignore' })
  return root
}

/**
 * Adds a symlink to the index and its target as a text file to the working tree, as in a Windows checkout
 */
function addSymlink(root, relativePath, target) {
  const file = path.join(root, relativePath)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, target)
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: root, input: target, encoding: 'utf8' })
  execFileSync('git', ['update-index', '--add', '--cacheinfo', `120000,${blob.trim()},${relativePath}`], { cwd: root })
}

const runChecker = root => spawnSync(process.execPath, [checker], { cwd: root, encoding: 'utf8' })

function expectPass(root) {
  const result = runChecker(root)
  assert.equal(result.status, 0, result.stderr)
}

function expectFail(root, message) {
  const result = runChecker(root)
  assert.notEqual(result.status, 0, result.stdout)
  assert.match(result.stderr, message)
}

void describe('check-agent-references', () => {
  void it('accepts files, folders, globs and line numbers', () => {
    expectPass(createFixture({
      'AGENTS.md':
        '`packages/core/src/index.ts:10-12` `packages/core/` `/packages/core` `packages/*/src/index.ts` [core](packages/core/src/index.ts#L1)',
    }))
  })

  void it('accepts paths ignored by git', () => {
    expectPass(createFixture({ 'AGENTS.md': '`packages/core/dist` `packages/core/dist/index.js`' }))
  })

  void it('ignores text that is not a repository path', () => {
    expectPass(createFixture({
      'AGENTS.md': [
        '`@likec4/core/types` `src/missing.ts` `packages/<name>/src` `likec4:model/{projectId}`',
        '[site](https://likec4.dev) [section](#section)',
        '```\n`packages/missing`\n```',
      ].join('\n'),
    }))
  })

  void it('rejects a missing path', () => {
    expectFail(
      createFixture({ '.agents/instructions/webapp.md': '`packages/core/src/missing.ts`' }),
      /webapp\.md: path does not exist: packages\/core\/src\/missing\.ts/,
    )
  })

  void it('rejects a path in the wrong case', () => {
    expectFail(createFixture({ 'AGENTS.md': '`packages/core/src/Index.ts`' }), /path does not exist/)
  })

  void it('rejects a glob without matches', () => {
    expectFail(createFixture({ 'AGENTS.md': '`packages/*/missing.ts`' }), /path does not exist/)
  })

  void it('resolves links from the folder of the file', () => {
    expectPass(createFixture({ '.agents/instructions/webapp.md': '[core](../../packages/core/src/index.ts)' }))
    expectFail(
      createFixture({ '.agents/instructions/webapp.md': '[core](packages/core/src/index.ts)' }),
      /link target does not exist/,
    )
  })

  void it('resolves symlinks from the folder of the symlink', () => {
    const files = { '.claude/agents/release.agent.md': 'release' }

    const valid = createFixture(files)
    addSymlink(valid, '.github/agents/release.agent.md', '../../.claude/agents/release.agent.md')
    expectPass(valid)

    const broken = createFixture(files)
    addSymlink(broken, '.github/agents/release.agent.md', '.claude/agents/release.agent.md')
    expectFail(broken, /release\.agent\.md: symlink target does not exist/)
  })
})
