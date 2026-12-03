import type { ImageExportIdentity, ImageExportResult, LikeC4Command } from './session'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, delimiter, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createImageExportSession } from './session'

const protocol = `#!/usr/bin/env node
process.stdout.write(JSON.stringify({ type: 'ready' }) + '\\n')
let pending = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => {
  pending += chunk
  let newline = pending.indexOf('\\n')
  while (newline >= 0) {
    const line = pending.slice(0, newline)
    pending = pending.slice(newline + 1)
    newline = pending.indexOf('\\n')
    if (line.trim() === '') continue
    const request = JSON.parse(line)
    const png = Buffer.from('local').toString('base64')
    process.stdout.write(JSON.stringify({
      type: 'result',
      id: request.id,
      ok: true,
      imageBase64: png,
    }) + '\\n')
  }
})
process.stdin.on('end', () => {
  process.exit(0)
})
`

const decoy = `#!/usr/bin/env node
process.stderr.write('Unknown argument: session\\n')
process.exit(1)
`

type Request = ImageExportIdentity & { viewId: string }

describe('png export session launcher', () => {
  const roots: string[] = []
  const previousPath = process.env['PATH']

  afterEach(async () => {
    process.env['PATH'] = previousPath
    // Windows keeps the directory locked until the spawned CLI has fully exited.
    await Promise.all(
      roots.splice(0).map(root => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })),
    )
  })

  it('runs the project binary instead of an earlier likec4 on PATH', async () => {
    const root = await mkdtemp(join(tmpdir(), 'likec4-prefer-local-'))
    roots.push(root)
    const localBin = join(root, 'node_modules', '.bin')
    const decoyBin = join(root, 'decoy')
    await mkdir(localBin, { recursive: true })
    await mkdir(decoyBin)
    await writeExecutable(join(localBin, 'likec4'), protocol)
    await writeExecutable(join(decoyBin, 'likec4'), decoy)
    process.env['PATH'] = `${decoyBin}${delimiter}${previousPath ?? ''}`

    const command: LikeC4Command = {
      kind: 'command',
      command: 'likec4',
      args: [],
      cwd: root,
    }
    const oneShot = async (): Promise<ImageExportResult> => ({
      buffer: Buffer.from('once'),
      cli: 'one-shot',
    })
    const client = createImageExportSession<Request>({
      resolveCommand: async () => command,
      commandKey: () => 'command',
      describeCommand: () => ({ cli: 'local likec4' }),
      toCapture: request => ({
        viewId: request.viewId,
        theme: 'light',
        format: 'png',
        sequence: false,
        notation: false,
        notationPosition: 'bottom-right',
        notationText: 'short',
        description: false,
      }),
      oneShot,
    })

    try {
      const rendered = await client.render({
        workspacePath: root,
        viewId: 'index',
        projectId: 'alpha',
        sessionTimeoutMinutes: 10,
      })
      expect(rendered.buffer.toString()).toBe('local')
      expect(rendered.cli).toBe('local likec4')
    } finally {
      client.dispose()
    }
  })
})

async function writeExecutable(path: string, source: string): Promise<void> {
  if (process.platform === 'win32') {
    // cmd.exe only runs PATHEXT names. A shebang file with no extension is invisible,
    // which is why npm ships a `.cmd` shim next to the real script.
    const script = `${path}.mjs`
    await writeFile(script, source)
    const command = `@echo off\r\n"${process.execPath}" "%~dp0${basename(path)}.mjs" %*\r\n`
    await writeFile(`${path}.cmd`, command)
    return
  }
  await writeFile(path, source)
  await chmod(path, 0o755)
}
