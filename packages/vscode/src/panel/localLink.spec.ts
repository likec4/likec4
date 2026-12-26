import { describe, expect, it, vi } from 'vitest'
import {
  type LocalLinkUri,
  parseLineSelection,
  prepareLocalLink,
  resolveLocalLinkTarget,
} from './localLink'

const posixFolder: LocalLinkUri = { scheme: 'file', authority: '', path: '/home/me/project' }
const windowsFolder: LocalLinkUri = { scheme: 'file', authority: '', path: '/c:/Users/me/project' }
const vfsFolder: LocalLinkUri = { scheme: 'vscode-vfs', authority: 'host', path: '/virtual' }
const vfsDriveFolder: LocalLinkUri = { scheme: 'vscode-vfs', authority: 'host', path: '/c:/project' }
const remoteFolder: LocalLinkUri = { scheme: 'vscode-remote', authority: 'ssh-remote+box', path: '/home/me/proj' }

describe('parseLineSelection', () => {
  it.each(
    [
      ['#L10-L30', { startLine: 9, endLine: 29 }],
      ['L10-L30', { startLine: 9, endLine: 29 }],
      ['#L1', { startLine: 0, endLine: 0 }],
      ['#L10-L10', { startLine: 9, endLine: 9 }],
    ] as const,
  )('parses %s', (fragment, expected) => {
    expect(parseLineSelection(fragment)).toEqual(expected)
  })

  it.each([
    undefined,
    '',
    'section',
    'L1=22',
    'L0',
    'L0-L5',
    'L30-L10',
    'L1-',
    'L1C2-L3C4',
  ])('returns null for unrecognized fragment %j', (fragment) => {
    expect(parseLineSelection(fragment)).toBeNull()
  })
})

describe('resolveLocalLinkTarget', () => {
  it('accepts a POSIX file inside the workspace and extracts the line selection', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/src/main.rs',
      query: 'raw=1',
      fragment: 'L10-L30',
    }, [posixFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'file', authority: '', path: '/home/me/project/src/main.rs' },
        selection: { startLine: 9, endLine: 29 },
      },
    })
  })

  it('opens a file without selection when the fragment is not a line range', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/src/main.rs',
      fragment: 'section-1',
    }, [posixFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'file', authority: '', path: '/home/me/project/src/main.rs' },
        selection: null,
      },
    })
  })

  it('rejects a path escaping the workspace with ..', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/../other/secret.ts',
    }, [posixFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('treats backslashes as literal filename characters on POSIX', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/../other\\..\\project/secret.ts',
    }, [posixFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('accepts a POSIX filename containing backslashes inside the workspace', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/src/a\\b.ts',
    }, [posixFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'file', authority: '', path: '/home/me/project/src/a\\b.ts' },
        selection: null,
      },
    })
  })

  it('returns the normalized path that containment was checked against', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/src/../main.ts',
      fragment: '#L2',
    }, [posixFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'file', authority: '', path: '/home/me/project/main.ts' },
        selection: { startLine: 1, endLine: 1 },
      },
    })
  })

  it('rejects a sibling prefix that only starts with the workspace path', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/home/me/project-other/src/main.ts',
    }, [posixFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('rejects a file outside the workspace', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/etc/passwd',
    }, [posixFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('accepts a Windows file inside the workspace regardless of drive letter case', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/C:/Users/me/project/src/main.rs',
      fragment: 'L2',
    }, [windowsFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'file', authority: '', path: '/C:/Users/me/project/src/main.rs' },
        selection: { startLine: 1, endLine: 1 },
      },
    })
  })

  it('rejects a Windows path escaping the workspace', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/c:/Users/me/project/../../Windows/win.ini',
    }, [windowsFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('rejects a Windows sibling folder with the same prefix', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/c:/Users/me/project-other/src/main.ts',
    }, [windowsFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('rejects backslash traversal on Windows paths', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: '',
      path: '/c:/Users/me/project\\..\\other\\main.ts',
    }, [windowsFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('rejects backslash traversal in a Windows UNC share', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'file',
      authority: 'server',
      path: '/share/project/..\\other\\main.ts',
    }, [{ scheme: 'file', authority: 'server', path: '/share/project' }]))
      .toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('accepts vscode-vfs targets inside a virtual workspace', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'vscode-vfs',
      authority: 'host',
      path: '/virtual/src/main.rs',
      fragment: 'L10-L30',
    }, [vfsFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'vscode-vfs', authority: 'host', path: '/virtual/src/main.rs' },
        selection: { startLine: 9, endLine: 29 },
      },
    })
  })

  it('rejects vscode-vfs targets in another authority', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'vscode-vfs',
      authority: 'other',
      path: '/virtual/src/main.rs',
    }, [vfsFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('rejects a different-case drive-shaped path on a case-sensitive vscode-vfs provider', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'vscode-vfs',
      authority: 'host',
      path: '/c:/PROJECT/secret.ts',
    }, [vfsDriveFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it('keeps backslashes literal in drive-shaped vscode-vfs paths', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'vscode-vfs',
      authority: 'host',
      path: '/c:/project/src/a\\b.ts',
    }, [vfsDriveFolder])).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'vscode-vfs', authority: 'host', path: '/c:/project/src/a\\b.ts' },
        selection: null,
      },
    })
  })

  it('accepts vscode-remote targets inside a remote workspace', () => {
    const result = resolveLocalLinkTarget({
      scheme: 'vscode-remote',
      authority: 'ssh-remote+box',
      path: '/home/me/proj/src/main.rs',
    }, [remoteFolder])
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'vscode-remote', authority: 'ssh-remote+box', path: '/home/me/proj/src/main.rs' },
        selection: null,
      },
    })
  })

  it('rejects a scheme that does not match the workspace folder', () => {
    expect(resolveLocalLinkTarget({
      scheme: 'vscode-vfs',
      authority: 'host',
      path: '/home/me/project/src/main.ts',
    }, [posixFolder])).toEqual({ ok: false, reason: 'outside-workspace' })
  })

  it.each([
    'https://example.com/src/main.ts',
    'http://example.com/src/main.ts',
  ])('rejects an http(s) link %s', (url) => {
    const parsed = new URL(url)
    expect(resolveLocalLinkTarget({
      scheme: parsed.protocol.slice(0, -1),
      authority: parsed.host,
      path: parsed.pathname,
    }, [posixFolder])).toEqual({ ok: false, reason: 'not-local' })
  })

  it('rejects an empty scheme', () => {
    expect(resolveLocalLinkTarget({ scheme: '', authority: '', path: '/home/me/project/a.ts' }, [posixFolder]))
      .toEqual({ ok: false, reason: 'not-local' })
  })
})

describe('prepareLocalLink', () => {
  const link: LocalLinkUri = {
    scheme: 'file',
    authority: '',
    path: '/home/me/project/src/main.rs',
    query: 'raw=1',
    fragment: 'L10-L30',
  }

  it('returns the target when the file exists', async () => {
    const exists = vi.fn(async () => true)
    const result = await prepareLocalLink(link, [posixFolder], exists)
    expect(result.ok).toBe(true)
    expect(exists).toHaveBeenCalledWith({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/src/main.rs',
    })
  })

  it('checks existence of the normalized target inside the workspace', async () => {
    const exists = vi.fn(async () => true)
    const result = await prepareLocalLink(
      {
        scheme: 'file',
        authority: '',
        path: '/home/me/project/src/../main.rs',
      },
      [posixFolder],
      exists,
    )
    expect(result).toEqual({
      ok: true,
      target: {
        uri: { scheme: 'file', authority: '', path: '/home/me/project/main.rs' },
        selection: null,
      },
    })
    expect(exists).toHaveBeenCalledWith({
      scheme: 'file',
      authority: '',
      path: '/home/me/project/main.rs',
    })
  })

  it('reports a missing file', async () => {
    const exists = vi.fn(async () => false)
    expect(await prepareLocalLink(link, [posixFolder], exists)).toEqual({ ok: false, reason: 'not-found' })
  })

  it('does not check existence for targets outside the workspace', async () => {
    const exists = vi.fn(async () => true)
    expect(
      await prepareLocalLink(
        {
          scheme: 'file',
          authority: '',
          path: '/etc/passwd',
        },
        [posixFolder],
        exists,
      ),
    ).toEqual({ ok: false, reason: 'outside-workspace' })
    expect(exists).not.toHaveBeenCalled()
  })

  it('does not check existence for non-local targets', async () => {
    const exists = vi.fn(async () => true)
    expect(
      await prepareLocalLink(
        {
          scheme: 'https',
          authority: 'example.com',
          path: '/src/main.ts',
        },
        [posixFolder],
        exists,
      ),
    ).toEqual({ ok: false, reason: 'not-local' })
    expect(exists).not.toHaveBeenCalled()
  })
})
