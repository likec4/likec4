import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const dir = new URL('./', import.meta.url)

const sources = readdirSync(dir, { recursive: true, encoding: 'utf-8' })
  .filter(file => file.endsWith('.ts') && !file.endsWith('.spec.ts'))

const importRe = /^\s*(?:import|export)\b[^'"]*?from\s+['"]([^'"]+)['"]/gm

describe('markdown-views module boundary', () => {
  it.each(sources)('%s imports only @likec4/core, yaml and local files', file => {
    const text = readFileSync(new URL(file, dir), 'utf-8')
    const specifiers = [...text.matchAll(importRe)].map(m => m[1]!)
    for (const specifier of specifiers) {
      const allowed = specifier === 'yaml'
        || specifier === '@likec4/core'
        || specifier.startsWith('@likec4/core/')
        || specifier.startsWith('./')
        || (file.includes('__test__') && specifier.startsWith('../'))
      expect(allowed, `${file}: ${specifier}`).toBe(true)
    }
  })
})
