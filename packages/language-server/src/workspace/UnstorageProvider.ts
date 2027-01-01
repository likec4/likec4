import type { LikeC4SharedServices } from '../module'
import { LRUMapWithDelete } from '@likec4/core/utils'
import { type Storage, createStorage, defineDriver } from 'unstorage'
import { logger } from '../logger'

export interface UnstorageModuleContext {
  unstorage(services: LikeC4SharedServices): Storage
}

export type { Storage as Unstorage } from 'unstorage'

/**
 * Number of entries kept in memory. The main consumer is the cache of layouts (`LikeC4Views`): every change
 * of a view adds an entry. In a workspace with more views, operations on all views lay them out again each time.
 */
const MEMORY_CAPACITY = 3000

/**
 * In-memory driver, evicts the least recently used entries when the capacity is reached.
 * Reports (once) when an evicted entry is requested again, i.e. the capacity is not enough.
 * The size alone does not tell it: the storage also fills up with outdated entries during editing.
 */
const lruDriver = defineDriver(({ capacity }: { capacity: number }) => {
  let data = new LRUMapWithDelete<string, any>(capacity)
  // `LRUMapWithDelete` keeps references to the removed values until their slots are reused,
  // so they are released explicitly here and in `removeItem`
  const clear = () => {
    data = new LRUMapWithDelete<string, any>(capacity)
    evicted.clear()
  }

  // Only the first evicted keys, to limit the memory
  const evicted = new Set<string>()
  let isReported = false

  const get = (key: string) => {
    if (!isReported && evicted.has(key) && !data.has(key)) {
      isReported = true
      evicted.clear()
      logger.error(
        'More than {capacity} layouts are needed, but only {capacity} are kept in memory, the rest are computed again each time. '
          + 'Consider using a cache directory (--cache-dir)',
        { capacity },
      )
    }
    return data.get(key) ?? null
  }
  const set = (key: string, value: unknown) => {
    const result = data.setpop(key, value)
    if (result?.evicted && !isReported && evicted.size < capacity) {
      evicted.add(result.key)
    }
  }
  return {
    name: 'likec4-lru',
    getInstance: () => data,
    hasItem: (key) => data.has(key),
    getItem: get,
    getItemRaw: get,
    setItem: set,
    setItemRaw: set,
    removeItem: (key) => {
      if (data.has(key)) {
        data.set(key, null)
        data.delete(key)
      }
    },
    getKeys: () => [...data.keys()],
    clear,
    dispose: clear,
  }
})

export const MemoryUnstorage: UnstorageModuleContext = {
  unstorage: () => createStorage({ driver: lruDriver({ capacity: MEMORY_CAPACITY }) }),
}
