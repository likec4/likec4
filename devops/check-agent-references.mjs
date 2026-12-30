#!/usr/bin/env node
// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov

/**
 * Checks that agent guidance points to files that exist:
 * - repository paths in inline code, such as `packages/core/src/index.ts` (globs and `file.ts:12` are allowed)
 * - relative Markdown links
 * - every tracked symlink
 *
 * Paths ignored by git are accepted, because generated files may be missing in a fresh checkout.
 * Paths relative to a package, such as `src/index.ts`, are not checked.
 */

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readFileSync, readlinkSync } from 'node:fs'
import path from 'node:path'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const lines = output => output.split('\0').filter(Boolean)
const inRoot = relativePath => existsSync(path.join(root, relativePath))

// The file list comes from git, so the case of a path is checked on case-insensitive file systems too
const files = lines(git('ls-files', '-z', '--cached', '--others', '--exclude-standard'))
const known = new Set(files)
const topLevel = new Set()
for (const file of files) {
  const segments = file.split('/')
  if (segments.length > 1) {
    topLevel.add(segments[0])
  }
  while (segments.pop() && segments.length > 0) {
    known.add(segments.join('/'))
  }
}

const isIgnored = relativePath =>
  // A pattern like `dist/` matches a missing folder only with the trailing slash
  [relativePath, `${relativePath}/`].some(candidate =>
    spawnSync('git', ['check-ignore', '--quiet', '--no-index', candidate], { cwd: root }).status === 0
  )

const resolves = relativePath => {
  if (relativePath.includes('*')) {
    return files.some(file => path.posix.matchesGlob(file, relativePath)) || isIgnored(relativePath)
  }
  return known.has(relativePath) || isIgnored(relativePath)
}

const isGuidance = file =>
  ['AGENTS.md', 'CONTRIBUTING.md', 'DESIGN.md', 'GLOSSARY.md'].includes(file)
  || (/^(\.agents|\.claude|\.github\/agents)\//.test(file) && file.endsWith('.md'))

// Files the guidance forbids to create
const forbidden = new Set(['.github/copilot-instructions.md'])

const failures = []

for (const file of files.filter(isGuidance)) {
  // A tracked file can be deleted in the working tree, and a broken symlink is reported below
  if (!inRoot(file)) {
    continue
  }
  const content = readFileSync(path.join(root, file), 'utf8').replace(/^ *(```+|~~~+)[\s\S]*?^ *\1 *$/gm, '')

  for (const [, code] of content.matchAll(/`([^`\s]+)`/g)) {
    const target = path.posix.normalize(code.replace(/^\//, '').replace(/:\d+(-\d+)?$/, '')).replace(/\/$/, '')
    const isPath = target.includes('/') && topLevel.has(target.split('/')[0]) && !/[<>{}$]|\.\.\./.test(target)
    if (isPath && !forbidden.has(target) && !resolves(target)) {
      failures.push(`${file}: path does not exist: ${code}`)
    }
  }

  for (const [, link] of content.replace(/`[^`\n]*`/g, '').matchAll(/\]\(\s*<?([^)\s>]+)/g)) {
    const [target] = link.split(/[#?]/)
    if (!target || /^[a-z][a-z\d+.-]*:/i.test(target)) {
      continue
    }
    const resolved = target.startsWith('/')
      ? path.posix.normalize(target.slice(1))
      : path.posix.join(path.posix.dirname(file), decodeURI(target))
    if (!resolves(resolved.replace(/\/$/, ''))) {
      failures.push(`${file}: link target does not exist: ${link}`)
    }
  }
}

for (const entry of lines(git('ls-files', '-z', '--stage'))) {
  const [metadata, file] = entry.split('\t')
  const link = path.join(root, file)
  if (!metadata.startsWith('120000 ') || !lstatSync(link, { throwIfNoEntry: false })) {
    continue
  }
  // Windows checkouts without symlink support have a text file with the target
  const target = (lstatSync(link).isSymbolicLink() ? readlinkSync(link) : readFileSync(link, 'utf8')).trim()
  if (!known.has(path.posix.join(path.posix.dirname(file), target).replace(/\/$/, ''))) {
    failures.push(`${file}: symlink target does not exist: ${target}`)
  }
}

if (failures.length > 0) {
  console.error('Agent reference validation failed:')
  for (const failure of failures) {
    console.error(`- ${failure}`)
  }
  process.exit(1)
}

console.log('Agent reference validation passed')
