import { expect, it, vi } from 'vitest'
import { isLocalAddress } from './share-link'

vi.mock('likec4:app-config', () => ({ useHashHistory: false }))
vi.mock('../../context/safeCtx', () => ({ useLikeC4ProjectContext: vi.fn() }))

it.each(['localhost', 'app.localhost', '127.0.0.1', '0.0.0.0', '[::1]'])('%s is local', host => {
  expect(isLocalAddress(host)).toBe(true)
})

it.each(['likec4.dev', 'localhost.example.com', 'mylocalhost', '192.168.1.5', '127.example.com', ''])(
  '%s is not local: others may open it',
  host => {
    expect(isLocalAddress(host)).toBe(false)
  },
)
