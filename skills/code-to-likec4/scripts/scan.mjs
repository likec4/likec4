#!/usr/bin/env node
// scan.mjs — node stdlib only. Walks TS/JS and Java, extracts imports + titles, spawns scan.py once, merges to IR JSON.
// Usage: node scan.mjs --root <dir> --out <file|-> [--max-files N] [--include-tests] [--include G ...] [--exclude G ...]
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const DEFAULT_IGNORE_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.venv',
  '__pycache__',
  '.git',
  'coverage',
  '.next',
  'out',
])
const DEFAULT_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.java'])
const TEST_RE =
  /(\.test\.|\.spec\.|__tests__|(^|\/)tests?\/|(^|\/)test_[^/]*\.(py|js|ts|mjs|cjs)$|_test\.(py|js|ts)$|_tests\.(py|js|ts)$|(^|\/)[^/]*(Test|Tests|IT)\.java$|(^|\/)src\/(?:test|[a-z][\w$]*Test)(?:[A-Z][\w$]*)?\/.*\.java$)/

/** Match `rel` against TEST_RE; a root named `src` keeps its name so Java source sets like `integrationTest/` still count. */
function isTestPath(root, rel) {
  return TEST_RE.test(basename(resolve(root)) === 'src' ? `src/${rel}` : rel)
}

/** Print CLI usage information for the scanner. */
function help() {
  console.log(`scan.mjs — scan TS/JS and Java (+ Python via scan.py) to IR JSON
Usage: node scan.mjs --root <dir> --out <file|-> [options]
Options:
  --root <dir>        repo root to scan (default .)
  --out <file|->      output file or - for stdout (default -)
  --max-files <n>     max source files (default 2000)
  --include <glob>    repeatable; if given, replaces default extensions
  --exclude <glob>    repeatable; merged with default ignores (glob match)
  --include-tests     include test files (default false)
  --no-symbols        file-level only: skip class/function symbols (routes kept
                      only with --symbol-kinds route; use for large repos where
                      per-function nodes flood the diagram)
  --symbol-kinds <csv> keep only these symbol kinds (subset of
                      class,function,variable,route; default all)
  -h, --help          show this help`)
}

/** Parse CLI arguments for the scanner. */
function parseArgs(argv) {
  const o = {
    root: '.',
    out: '-',
    maxFiles: 2000,
    include: [],
    exclude: [],
    includeTests: false,
    noSymbols: false,
    symbolKinds: null,
    help: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--root') o.root = argv[++i]
    else if (a === '--out') o.out = argv[++i]
    else if (a === '--max-files') o.maxFiles = Number(argv[++i])
    else if (a === '--include') o.include.push(argv[++i])
    else if (a === '--exclude') o.exclude.push(argv[++i])
    else if (a === '--include-tests') o.includeTests = true
    else if (a === '--no-symbols') o.noSymbols = true
    else if (a === '--symbol-kinds') o.symbolKinds = String(argv[++i]).split(',').map((s) => s.trim()).filter(Boolean)
    else if (a === '-h' || a === '--help') o.help = true
  }
  return o
}

/** Read root-level .gitignore patterns as relative ignore rules. */
function loadGitignore(root) {
  const p = join(root, '.gitignore')
  if (!existsSync(p)) return []
  // Root-anchored entries lose their leading `/`; keep the trailing `/` so
  // excluded() can still treat directory-only patterns correctly.
  return readFileSync(p, 'utf8').split('\n').map((l) => l.trim()).filter((l) =>
    l && !l.startsWith('#') && !l.startsWith('!')
  ).map((l) => l.replace(/^\//, ''))
}

/** Convert a glob pattern (supporting `*`, `**`, `?`, and `[...]`) into a RegExp. */
function globToRegExp(pat) {
  let out = ''
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i]
    if (c === '*') {
      if (pat[i + 1] === '*') {
        if (pat[i + 2] === '/') {
          out += '(?:.*/)?'
          i += 2
        } else {
          out += '.*'
          i++
        }
      } else {
        out += '[^/]*'
      }
    } else if (c === '?') {
      out += '[^/]'
    } else if (c === '[') {
      let j = i + 1
      if (pat[j] === '!' || pat[j] === '^') j++
      if (pat[j] === ']') j++
      while (j < pat.length && pat[j] !== ']') j++
      if (j < pat.length) {
        let cls = pat.slice(i + 1, j)
        let neg = ''
        if (cls[0] === '!' || cls[0] === '^') {
          neg = '^'
          cls = cls.slice(1)
        }
        out += `[${neg}${cls.replace(/\\/g, '\\\\')}]`
        i = j
      } else {
        out += '\\['
      }
    } else if (/[.+^${}()|\\]/.test(c)) {
      out += `\\${c}`
    } else {
      out += c
    }
  }
  return new RegExp(`^${out}$`)
}

/** Check whether a relative path is ignored by directory defaults, gitignore, or extra excludes. */
function excluded(rel, ignoreDirs, gitignore, extra, isDir = false) {
  // rel uses forward slashes (normalized by callers). Segment semantics
  // (gitignore-like): `data/` matches only a directory segment, never
  // `database.py`; `--exclude` entries are globs, merged with defaults.
  const parts = rel.split('/').filter((p) => p && p !== '.')
  if (parts.some((p) => ignoreDirs.has(p))) return true
  if (parts.some((p) => p.startsWith('.')) && parts[0] !== '.') return true
  for (const raw of [...gitignore, ...extra]) {
    if (!raw) continue
    const dirOnly = raw.endsWith('/')
    const pat = dirOnly ? raw.slice(0, -1) : raw
    if (!pat.includes('/')) {
      const rx = globToRegExp(pat)
      const scope = dirOnly && !isDir ? parts.slice(0, -1) : parts
      if (scope.some((s) => rx.test(s))) return true
    } else {
      const rx = globToRegExp(pat)
      if (rx.test(rel) || (isDir && rx.test(`${rel}/`))) return true
      if (dirOnly && (rel === pat || rel.startsWith(`${pat}/`))) return true
    }
  }
  return false
}

/** Recursively collect matching source files up to the file budget limit. */
function walk(root, o, gitignore) {
  const files = []
  const stack = [root]
  while (stack.length) {
    const dir = stack.pop()
    let entries
    try {
      entries = readdirSync(dir)
    } catch {
      continue
    }
    for (const e of entries) {
      const full = join(dir, e)
      const rel = relative(root, full).replace(/\\/g, '/')
      let st
      try {
        st = lstatSync(full)
      } catch {
        continue
      }
      if (st.isSymbolicLink()) continue
      if (st.isDirectory()) {
        if (!excluded(rel, DEFAULT_IGNORE_DIRS, gitignore, o.exclude, true)) stack.push(full)
      } else if (st.isFile()) {
        if (excluded(rel, DEFAULT_IGNORE_DIRS, gitignore, o.exclude)) continue
        if (!o.includeTests && isTestPath(root, rel)) continue
        const ext = extname(e)
        if (ext === '.py') continue // handled by scan.py
        if (o.include.length) {
          // Explicit includes replace the default extension list; match both the
          // relative path and the basename so `*.vue` and `src/**/*.vue` work.
          const matched = o.include.some((g) => {
            const rx = globToRegExp(g)
            return rx.test(rel) || rx.test(e)
          })
          if (!matched) continue
        } else if (!DEFAULT_EXTS.has(ext)) continue
        files.push(full)
      }
    }
  }
  return files.slice(0, o.maxFiles + 1)
}

/** Convert a full file path to a root-relative extensionless module identifier. */
function toModuleName(root, full) {
  return relative(root, full).replace(/\\/g, '/').replace(/\.(tsx?|jsx?|mjs|cjs)$/, '')
}

/** Compute character offsets for the start of each line in a source string. */
function lineOffsets(src) {
  const offs = [0]
  for (let i = src.indexOf('\n'); i !== -1; i = src.indexOf('\n', i + 1)) offs.push(i + 1)
  return offs
}
/** Map a character offset index to a 0-indexed line number via binary search. */
function lineOf(offs, index) {
  let lo = 0
  let hi = offs.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (offs[mid] <= index) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  return Math.max(0, lo - 1)
}

/** Derive an HTTP route path from a file path convention (e.g. Next.js/Vercel). */
function fileRoute(file) {
  const p = String(file || '').replace(/\.(tsx?|jsx?|mjs|cjs)$/, '').replace(/(^|\/)index$/, '')
  return `/${p.replace(/^\/+/, '')}` || '/'
}

/** Extract imports and symbol declarations (classes, functions, routes) from TS/JS source. */
function extractTs(src, file = '') {
  const offs = lineOffsets(src)
  const at = (index) => lineOf(offs, index)
  const imports = []
  const re =
    /(?:import\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)|import\(\s*['"]([^'"]+)['"]\s*\)|export\s+(?!type\b)(?:\*(?:\s+as\s+[\w$]+)?|\{([^}]*)\})\s*from\s+['"]([^'"]+)['"])/g
  let m
  while ((m = re.exec(src))) {
    if (m[1]) imports.push(m[1])
    else if (m[2]) imports.push(m[2])
    else if (m[3]) imports.push(m[3])
    else if (m[5]) {
      const braceContent = m[4]
      if (braceContent) {
        const items = braceContent.split(',').map((s) => s.trim()).filter(Boolean)
        if (items.length > 0 && items.every((s) => s.startsWith('type ') || s.startsWith('type\t'))) continue
      }
      imports.push(m[5])
    }
  }
  const symbols = []
  const patterns = [
    [/export\s+(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/g, 'class'],
    [/export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g, 'function'],
    [/export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g, 'variable'],
    [/(?:^|[;}\n])\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g, 'function'],
  ]
  for (const [rx, kind] of patterns) {
    let x
    while ((x = rx.exec(src))) symbols.push({ name: x[1], kind, line: at(x.index) })
  }
  // Vercel/Next.js file-convention handlers: `export async function POST(...)`
  // in api/chat.js serves POST /api/chat. Symbol keeps the code identifier;
  // the route path goes in `route` (rendered as description).
  const verbRe = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\s*\(/g
  while ((m = verbRe.exec(src))) {
    const route = `${m[1]} ${fileRoute(file)}`
    // Upgrade the matching exported-function symbol instead of duplicating it
    // (merge dedupes by name, so a second entry would be dropped anyway).
    const existing = symbols.find((s) => s.name === m[1] && s.kind === 'function')
    if (existing) {
      existing.kind = 'route'
      existing.route = route
    }
    else symbols.push({ name: m[1], kind: 'route', line: at(m.index), route })
  }
  // Express/Fastify-style route registrations: app.get('/path', ...) / router.post("...").
  // Path must start with '/' — this excludes lookalikes like headers.get('origin').
  // Root path '/' alone is valid (second char class is *-quantified).
  const routeRe =
    /([A-Za-z_$][\w$]*)\s*\.\s*(get|post|put|delete|patch|head|options|use|all)\s*\(\s*['"`](\/[^'"` ]*)['"`]/g
  while ((m = routeRe.exec(src))) {
    symbols.push({
      name: `${m[2].toUpperCase()} ${m[3]}`,
      kind: 'route',
      line: at(m.index),
      route: `${m[2].toUpperCase()} ${m[3]}`,
    })
  }
  // Chained style: router.route('/path').get(h).post(h) — path lives on .route().
  // Tail runs to `;` so handler args with parens (e.g. auth('x')) don't cut it off.
  const chainRe = /\.route\(\s*['"`](\/[^'"` ]*)['"`]\s*\)([^;]*);/g
  while ((m = chainRe.exec(src))) {
    for (const h of m[2].matchAll(/\.\s*(get|post|put|delete|patch|head|options)\s*\(/g)) {
      const route = `${h[1].toUpperCase()} ${m[1]}`
      symbols.push({ name: route, kind: 'route', line: at(m.index), route })
    }
  }
  // Arrow/wrapped handlers: const createUser = catchAsync(async (req, res) => ...).
  // Only when the initializer contains `=>` (skips plain values like `const x = (1+2)`).
  const arrowRe = /(?:^|[;}\n])\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=(?=[^;]{0,300}=>)/g
  while ((m = arrowRe.exec(src))) {
    if (!symbols.some((s) => s.name === m[1])) symbols.push({ name: m[1], kind: 'function', line: at(m.index) })
  }
  // NestJS-style decorators: @Controller('prefix') class + @Get('path') handler.
  const ctrl = /@Controller\(\s*['"`]([^'"`]*?)['"`]\s*\)/.exec(src)
  const prefix = (ctrl?.[1] || '').replace(/^\/|\/$/g, '')
  // Additional stacked decorators between route and method (e.g. @HttpCode)
  // are skipped; the gap must not cross `;`/`{` (stays within the decorator run).
  const nestRe =
    /@(Get|Post|Put|Delete|Patch|Head|Options)\(\s*(?:['"`]([^'"`]*?)['"`]\s*)?\)((?:[^\n;{}]*\n)*?)\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(/g
  while ((m = nestRe.exec(src))) {
    const path = [prefix, (m[2] || '').replace(/^\/|\/$/g, '')].filter(Boolean).join('/')
    const route = `${m[1].toUpperCase()} /${path}`
    symbols.push({ name: m[4], kind: 'route', line: at(m.index), route })
  }
  return { imports, symbols }
}

/**
 * Blank Java comments (and, with `strings`, the contents of string, text block and char literals)
 * with spaces, keeping newlines so offsets and line numbers stay aligned with the source.
 */
function maskJava(src, strings) {
  const blank = (s) => s.replace(/[^\n]/g, ' ')
  let out = ''
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '/') {
      const end = src.indexOf('\n', i)
      const j = end === -1 ? src.length : end
      out += blank(src.slice(i, j))
      i = j
    } else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      const j = end === -1 ? src.length : end + 2
      out += blank(src.slice(i, j))
      i = j
    } else if (src.startsWith('"""', i)) {
      let end = src.indexOf('"""', i + 3)
      while (end !== -1 && /(^|[^\\])(\\\\)*\\$/.test(src.slice(Math.max(i + 3, end - 64), end))) {
        end = src.indexOf('"""', end + 1)
      }
      const body = src.slice(i + 3, end === -1 ? src.length : end)
      out += `"""${strings ? blank(body) : body}${end === -1 ? '' : '"""'}`
      i = end === -1 ? src.length : end + 3
    } else if (c === '"' || c === '\'') {
      let j = i + 1
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1
      const closed = src[j] === c
      const body = src.slice(i + 1, Math.min(j, src.length))
      out += `${c}${strings ? blank(body) : body}${closed ? c : ''}`
      i = closed ? j + 1 : Math.min(j, src.length)
    } else {
      out += c
      i++
    }
  }
  return out
}

/** Return the index of the `)` matching the `(` at `open` (or the end of the text). */
function closeParen(text, open) {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) return i
  }
  return text.length - 1
}

/**
 * Read a Spring mapping path from annotation arguments: `"/x"`, `{"/x", "/y"}`, `value = "/x"` or `path = "/x"`.
 * A constant (`Paths.ITEM`) is kept as `<Paths.ITEM>` so it is not mistaken for the root path.
 */
function mappingPath(args) {
  const named = /\b(?:value|path)\s*=\s*\{?\s*"([^"]*)"/.exec(args)
  if (named) return named[1]
  const positional = /^\s*\{?\s*"([^"]*)"/.exec(args)
  if (positional) return positional[1]
  const constant = /\b(?:value|path)\s*=\s*\{?\s*([A-Za-z_$][\w$.]*)/.exec(args)
    || /^\s*\{?\s*([A-Za-z_$][\w$.]*)\s*(?:[,}+]|$)/.exec(args)
  return constant ? `<${constant[1]}>` : ''
}

/** Find the method name declared after the annotation run that starts at `i` (`bare` has literals blanked). */
function methodNameAfter(bare, i) {
  while (i < bare.length) {
    while (/\s/.test(bare[i] ?? '')) i++
    const a = bare[i] === '@' ? /^@[\w$.]+/.exec(bare.slice(i, i + 200)) : null
    if (!a) break
    i += a[0].length
    let j = i
    while (/\s/.test(bare[j] ?? '')) j++
    if (bare[j] === '(') i = closeParen(bare, j) + 1
  }
  // Annotations after a modifier (`public @Nullable(x) Foo get()`) would otherwise read as the method name.
  const window = bare.slice(i, i + 500).replace(/@[\w$.]+(\s*\((?:[^()]|\([^()]*\))*\))?/g, (m) => ' '.repeat(m.length))
  const head = /^[^;{}]*?([A-Za-z_$][\w$]*)\s*\(/.exec(window)
  return head ? head[1] : null
}

/**
 * Extract package, imports, top-level types (with extends/implements), Spring MVC routes and
 * referenced type names from Java source.
 */
function extractJava(src) {
  const code = maskJava(src, false)
  const bare = maskJava(src, true)
  const offs = lineOffsets(src)
  const at = (index) => lineOf(offs, index) + 1
  const depth = new Int32Array(bare.length + 1)
  for (let i = 0, d = 0; i < bare.length; i++) {
    depth[i] = d
    if (bare[i] === '{') d++
    else if (bare[i] === '}') d = Math.max(0, d - 1)
  }
  // `[ \t]*` rather than `\s*`: with /m, `^\s*` rescans every blank line of a long masked block (quadratic).
  const pkg = (/^[ \t]*package\s+([\w$.]+)\s*;/m.exec(bare) || [])[1] || ''
  const imports = []
  for (const m of bare.matchAll(/^[ \t]*import\s+(static\s+)?([\w$.]+?)(\.\*)?\s*;/gm)) {
    imports.push({ name: m[2], isStatic: Boolean(m[1]), wildcard: Boolean(m[3]) })
  }
  const types = []
  let prevClose = 0
  for (const m of bare.matchAll(/(?:^|[^\w$.])(class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/g)) {
    const index = m.index + m[0].length - m[2].length
    if (depth[index] !== 0 || index < prevClose) continue
    const brace = bare.indexOf('{', index)
    let close = bare.length
    for (let j = brace + 1; brace !== -1 && j < bare.length; j++) {
      if (bare[j] === '}' && depth[j] === 1) {
        close = j
        break
      }
    }
    const annotations = bare.slice(prevClose, index)
    prevClose = close
    let header = bare.slice(index + m[2].length, brace === -1 ? bare.length : brace)
    for (let prev = ''; prev !== header;) {
      prev = header
      header = header.replace(/<[^<>]*>/g, '')
    }
    header = header.replace(/\([^)]*\)/g, ' ')
    const names = (rx) =>
      ((rx.exec(header) || [])[1] || '').split(',').map((s) => s.trim().split('.').pop()).filter(Boolean)
    types.push({
      name: m[2],
      line: at(index),
      start: index - annotations.length,
      index,
      brace,
      close,
      // Feign interfaces describe outbound calls to another service, not routes this code serves.
      feign: /@(?:[\w$]+\.)*FeignClient\b/.test(annotations),
      prefix: null,
      methods: [],
      extends: [
        ...names(/\bextends\s+([\w$.,\s]+?)(?=\bimplements\b|\bpermits\b|$)/),
        ...names(/\bimplements\s+([\w$.,\s]+?)(?=\bpermits\b|$)/),
      ],
    })
  }
  const routes = []
  for (const m of bare.matchAll(/@(?:[\w$]+\.)*(Get|Post|Put|Delete|Patch|Request)Mapping\b/g)) {
    const d = depth[m.index]
    if (d > 1) continue
    const owner = types.find((t) =>
      d === 0 ? t.start <= m.index && m.index < t.index : t.brace < m.index && m.index < t.close
    )
    if (!owner || owner.feign) continue
    let end = m.index + m[0].length
    let args = ''
    let bareArgs = ''
    let j = end
    while (/\s/.test(bare[j] ?? '')) j++
    if (bare[j] === '(') {
      const close = closeParen(bare, j)
      args = code.slice(j + 1, close)
      bareArgs = bare.slice(j + 1, close)
      end = close + 1
    }
    const path = mappingPath(args).replace(/^\/|\/$/g, '')
    const methods = /\bmethod\s*=\s*(\{[^}]*\}|[\w$.]+)/.exec(bareArgs)?.[1] ?? ''
    const verbs = m[1] === 'Request'
      ? [...new Set(methods.match(/\b(?:GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS|TRACE)\b/g))]
      : [m[1].toUpperCase()]
    if (d === 0) {
      if (m[1] === 'Request' && owner.prefix === null) {
        owner.prefix = path
        owner.methods = verbs
      }
      continue
    }
    const name = methodNameAfter(bare, end)
    if (!name) continue
    routes.push({ name, line: at(m.index), path, verbs, owner })
  }
  const symbols = [
    ...types.map((t) => ({ name: t.name, kind: 'class', line: t.line, extends: t.extends })),
    ...routes.map((r) => {
      // Spring serves the union of the class-level and handler-level methods; neither restricts → any method.
      const verb = [...new Set([...r.owner.methods, ...r.verbs])].join(',') || 'ALL'
      const route = `${verb} /${[r.owner.prefix, r.path].filter(Boolean).join('/')}`
      return { name: r.name, kind: 'route', line: r.line, route, verb }
    }),
  ]
  const body = bare.replace(/^[ \t]*(?:package|import)\b[^;]*;/gm, '')
  // ALL_CAPS tokens are constants, not types; a project type spelled that way is rare enough to miss.
  const refs = new Set((body.match(/(?<![\w$.])[A-Z][\w$]*/g) || []).filter((r) => !/^[A-Z][A-Z0-9_]+$/.test(r)))
  const qualified = new Set(body.match(/(?<![\w$.])[a-z_][\w$]*(?:\.[a-z_][\w$]*)*\.[A-Z][\w$]*/g) || [])
  return { pkg, imports, types: types.map((t) => t.name), symbols, refs, qualified }
}

/**
 * Resolve Java imports, wildcard imports and same-package references to the scanned files
 * that declare the referenced types. Types outside the scanned tree (JDK, libraries) are skipped.
 */
function resolveJava(parsed) {
  const typeIndex = new Map()
  for (const p of parsed) {
    for (const t of p.types) {
      const fqn = p.pkg ? `${p.pkg}.${t}` : t
      if (!typeIndex.has(fqn)) typeIndex.set(fqn, [])
      typeIndex.get(fqn).push(p.rel)
    }
  }
  const shared = (a, b) => {
    const x = a.split('/'), y = b.split('/')
    let n = 0
    while (n < x.length && x[n] === y[n]) n++
    return n
  }
  // Modules of one repo often declare the same FQN: prefer the file itself, then the closest path.
  const pick = (fqn, from) => {
    const files = typeIndex.get(fqn)
    if (!files) return null
    if (files.includes(from)) return from
    return files.reduce((best, f) => shared(f, from) > shared(best, from) ? f : best)
  }
  // Nested types and static members: drop trailing segments, but never down to a bare package.
  const lookup = (fqn, trims, from) => {
    for (let name = fqn, n = 0; n <= trims && name; n++, name = name.slice(0, Math.max(0, name.lastIndexOf('.')))) {
      if (n > 0 && !/(^|\.)[A-Z][\w$]*$/.test(name)) break
      const hit = pick(name, from)
      if (hit) return hit
    }
    return null
  }
  const out = new Map()
  for (const p of parsed) {
    const deps = new Set()
    const add = (hit) => hit && hit !== p.rel && deps.add(hit)
    const explicit = new Set(p.imports.filter((i) => !i.wildcard && !i.isStatic).map((i) => i.name.split('.').pop()))
    const implicit = [...p.refs].filter((r) => !explicit.has(r))
    // Same-package types shadow wildcard imports, so a wildcard package is searched only for the rest.
    const samePackage = new Map(implicit.map((r) => [r, pick(p.pkg ? `${p.pkg}.${r}` : r, p.rel)]))
    for (const imp of p.imports) {
      if (imp.wildcard && !imp.isStatic) {
        add(pick(imp.name, p.rel))
        for (const ref of implicit) if (!samePackage.get(ref)) add(pick(`${imp.name}.${ref}`, p.rel))
      } else {
        add(lookup(imp.name, imp.isStatic && !imp.wildcard ? 2 : 1, p.rel))
      }
    }
    for (const hit of samePackage.values()) add(hit)
    for (const q of p.qualified ?? []) add(lookup(q, 1, p.rel))
    out.set(p.rel, [...deps].sort())
  }
  return out
}

/**
 * Strip single-line and multi-line comments from JSONC text without treating
 * block comment delimiters (`/*` and `*\/`) inside string literals as comment markers.
 */
function stripJsonComments(text) {
  let out = ''
  let inStr = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    const n = text[i + 1]
    if (inStr) {
      out += c
      if (c === '\\') out += text[++i] ?? ''
      else if (c === '"') inStr = false
    } else if (c === '"') {
      inStr = true
      out += c
    } else if (c === '/' && n === '/') {
      while (i < text.length && text[i] !== '\n') i++
      out += '\n'
    } else if (c === '/' && n === '*') {
      i += 2
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++
      i++
    } else out += c
  }
  return out
}

/** Strip trailing commas from object and array literals in JSONC text. */
function stripTrailingCommas(text) {
  let out = ''
  let inStr = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      out += c
      if (c === '\\') out += text[++i] ?? ''
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') {
      inStr = true
      out += c
      continue
    }
    if (c === ',') {
      let j = i + 1
      while (j < text.length && /\s/.test(text[j])) j++
      if (text[j] === '}' || text[j] === ']') continue
    }
    out += c
  }
  return out
}

/**
 * Load baseUrl and path alias mappings from tsconfig.json.
 * Supports JSONC comments and trailing commas. Returns empty config on parse error.
 */
function loadTsconfig(root) {
  const p = join(root, 'tsconfig.json')
  if (!existsSync(p)) return { baseUrl: '', paths: [] }
  try {
    const source = readFileSync(p, 'utf8').replace(/^\uFEFF/, '')
    const raw = stripTrailingCommas(stripJsonComments(source))
    const cfg = JSON.parse(raw).compilerOptions || {}
    const paths = Object.entries(cfg.paths || {}).map(([k, v]) => ({
      prefix: k.replace(/\/\*$/, '/').replace(/\*$/, ''),
      target: String((Array.isArray(v) ? v[0] : v) || '').replace(/\/\*$/, '/').replace(/\*$/, ''),
    })).filter((e) => e.prefix)
    paths.sort((a, b) => b.prefix.length - a.prefix.length)
    return { baseUrl: (cfg.baseUrl || '').replace(/\/$/, ''), paths }
  } catch {
    return { baseUrl: '', paths: [] }
  }
}

/**
 * Map a tsconfig `paths` alias to a root-relative, extensionless module path.
 * `paths` targets are relative to `baseUrl` (or the tsconfig location when unset).
 */
function resolveAlias(spec, tsconfig, root) {
  for (const { prefix, target } of tsconfig.paths) {
    if (spec.startsWith(prefix)) {
      const rest = spec.slice(prefix.length).replace(/\.(tsx?|jsx?|mjs|cjs)$/, '')
      const prefixed = `${tsconfig.baseUrl ? `${tsconfig.baseUrl}/` : ''}${target}${rest}`
      return relative(root, resolve(root, prefixed)).replace(/\\/g, '/').replace(/\/index$/, '')
    }
  }
  return null
}

/**
 * Resolve a bare import specifier against tsconfig baseUrl when the target exists on disk.
 */
function resolveBaseUrl(spec, root, baseUrl) {
  if (!baseUrl || spec.startsWith('.') || spec.startsWith('/')) return null
  const mod = spec.replace(/\.(tsx?|jsx?|mjs|cjs)$/, '')
  for (const cand of [`${baseUrl}/${mod}`, `${baseUrl}/${mod}/index`]) {
    for (const ext of ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']) {
      const rel = `${cand}${ext}`.replace(/^\.\//, '')
      if (existsSync(join(root, rel))) {
        return rel.replace(/\/index\.(tsx?|jsx?|mjs|cjs)$/, '').replace(/\.(tsx?|jsx?|mjs|cjs)$/, '')
      }
    }
  }
  return null
}

/** Extract the extensionless file base name. */
function baseName(p) {
  const b = p.split('/').pop()
  return b.replace(/\.(tsx?|jsx?|mjs|cjs)$/, '')
}

const args = parseArgs(process.argv.slice(2))
if (args.help) {
  help()
  process.exit(0)
}
if (!existsSync(args.root)) {
  console.error(`root not found: ${args.root}`)
  process.exit(2)
}

const gitignore = loadGitignore(args.root)
const tsconfig = loadTsconfig(args.root)
if (tsconfig.paths.length) console.error(`scan.mjs: tsconfig paths: ${tsconfig.paths.map((p) => p.prefix).join(', ')}`)
const files = walk(args.root, args, gitignore)
if (files.length > args.maxFiles) {
  console.error(`over budget: ${files.length} files > --max-files ${args.maxFiles}; narrow --include/--exclude`)
  process.exit(3)
}

const elements = []
const javaParsed = []
for (const full of files) {
  const rel = relative(args.root, full).replace(/\\/g, '/')
  if (rel.endsWith('.java')) {
    if (/(^|\/)(package|module)-info\.java$/.test(rel)) continue
    let parsed = { pkg: '', imports: [], types: [], symbols: [], refs: new Set(), qualified: new Set() }
    try {
      parsed = extractJava(readFileSync(full, 'utf8'))
    } catch { /* unreadable -> bare record */ }
    javaParsed.push({ rel, ...parsed })
    continue
  }
  let symbols = [], imports = [], srcText = ''
  try {
    srcText = readFileSync(full, 'utf8')
    ;({ imports, symbols } = extractTs(srcText, rel))
  } catch { /* unreadable -> bare record */ }
  const mod = toModuleName(args.root, full)
  const aliasImports = []
  for (const spec of imports) {
    if (spec.startsWith('.')) continue
    const resolved = resolveAlias(spec, tsconfig, args.root) || resolveBaseUrl(spec, args.root, tsconfig.baseUrl)
    if (resolved) aliasImports.push({ from: spec, to: resolved })
  }
  // Barrel files re-export other modules (e.g. `export * from`, `export { ... } from`, `export * as ... from`).
  // Flag them so labeling can drop the shim and wire imports straight to the implementation.
  const strippedCode = srcText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '').trim()
  const barrelRe = /export\s+(?:type\s+)?(?:\*(?:\s+as\s+[\w$]+)?|\{([^}]*)\})\s*from\s+['"]([^'"]+)['"];?/g
  const targets = []
  const remaining = strippedCode.replace(barrelRe, (match, braceContent, spec) => {
    if (match.startsWith('export type')) return ''
    if (braceContent) {
      const items = braceContent.split(',').map((s) => s.trim()).filter(Boolean)
      if (items.length > 0 && items.every((s) => s.startsWith('type ') || s.startsWith('type\t'))) return ''
    }
    targets.push(spec)
    return ''
  }).trim()
  const barrelTargets = targets.length > 0 && remaining === '' ? targets : null
  elements.push({
    file: rel,
    lang: 'ts',
    module: mod,
    title: baseName(rel),
    symbol: null,
    line: 1,
    parent: null,
    rawImports: imports.filter((s) => s.startsWith('.')),
    rawDepCount: imports.length,
    rawAllImports: imports,
    aliasImports,
    barrelTargets: barrelTargets || undefined,
  })
  const seen = new Set()
  const keepKind = (kind) => !args.noSymbols && (!args.symbolKinds || args.symbolKinds.includes(kind))
  for (const s of symbols) {
    if (seen.has(s.name)) continue
    seen.add(s.name)
    if (!keepKind(s.kind)) continue
    elements.push({
      file: rel,
      lang: 'ts',
      module: `${mod}.${s.name}`,
      title: s.name,
      symbol: s.name,
      symbolKind: s.kind,
      line: s.line,
      parent: rel,
      rawImports: [],
      rawDepCount: 0,
      rawAllImports: [],
      route: s.route ?? null,
      extends: [],
      calls: [],
    })
  }
}

const javaDeps = resolveJava(javaParsed)
for (const p of javaParsed) {
  const base = p.rel.split('/').pop().replace(/\.java$/, '')
  const mod = p.pkg ? `${p.pkg}.${base}` : base
  // The type named after the file is the file element itself (emit.mjs drops same-name children).
  const primary = p.symbols.find((s) => s.kind === 'class' && s.name === base)
  elements.push({
    file: p.rel,
    lang: 'java',
    module: mod,
    title: base,
    symbol: null,
    line: 1,
    parent: null,
    rawImports: javaDeps.get(p.rel) ?? [],
    rawDepCount: p.imports.length,
    rawAllImports: [],
    aliasImports: [],
    extends: primary?.extends ?? [],
  })
  const seen = new Set([base.toLowerCase()])
  const keepKind = (kind) => !args.noSymbols && (!args.symbolKinds || args.symbolKinds.includes(kind))
  for (const s of p.symbols) {
    if (s === primary) continue
    let name = s.name
    if (s.kind === 'route') {
      // Overloads and handlers named like the file or a type would otherwise collide or be dropped.
      if (seen.has(name.toLowerCase())) name = `${s.name}_${s.verb.split(',')[0].toLowerCase()}`
      for (let n = 2; seen.has(name.toLowerCase()); n++) name = `${s.name}_${n}`
    } else if (seen.has(name.toLowerCase())) {
      continue
    }
    seen.add(name.toLowerCase())
    if (!keepKind(s.kind)) continue
    elements.push({
      file: p.rel,
      lang: 'java',
      module: `${mod}.${name}`,
      title: name,
      symbol: name,
      symbolKind: s.kind,
      line: s.line,
      parent: p.rel,
      rawImports: [],
      rawDepCount: 0,
      rawAllImports: [],
      route: s.route ?? null,
      extends: s.extends ?? [],
      calls: [],
    })
  }
}

/** Quickly check whether the repository contains any non-ignored Python files. */
function hasPyFiles(root, o, gitignore) {
  const stack = [root]
  while (stack.length) {
    const dir = stack.pop()
    let entries
    try {
      entries = readdirSync(dir)
    } catch {
      continue
    }
    for (const e of entries) {
      const full = join(dir, e)
      const rel = relative(root, full).replace(/\\/g, '/')
      let st
      try {
        st = lstatSync(full)
      } catch {
        continue
      }
      if (st.isSymbolicLink()) continue
      if (st.isDirectory()) {
        if (!excluded(rel, DEFAULT_IGNORE_DIRS, gitignore, o.exclude, true)) stack.push(full)
      } else if (e.endsWith('.py') && !excluded(rel, DEFAULT_IGNORE_DIRS, gitignore, o.exclude)) {
        if (o.include.length) {
          const matched = o.include.some((g) => {
            const rx = globToRegExp(g)
            return rx.test(rel) || rx.test(e)
          })
          if (!matched) continue
        }
        if (o.includeTests || !TEST_RE.test(rel)) return true
      }
    }
  }
  return false
}

// Single spawn of scan.py for Python (skipped for TS/JS-only repos).
const pyElements = []
const scanPy = join(HERE, 'scan.py')
let pyBudgetExceeded = false
if (!hasPyFiles(args.root, args, gitignore)) {
  console.error('scan.mjs: no Python files, skipping scan.py')
} else {
  try {
    const remainingBudget = Math.max(0, args.maxFiles - files.length)
    const r = spawnSync('python3', [
      scanPy,
      '--root',
      args.root,
      '--max-files',
      String(remainingBudget),
      ...args.include.flatMap((g) => ['--include', g]),
      ...(args.includeTests ? ['--include-tests'] : []),
      ...(args.noSymbols ? ['--no-symbols'] : []),
      ...(args.symbolKinds ? ['--symbol-kinds', args.symbolKinds.join(',')] : []),
      ...args.exclude.flatMap((e) => ['--exclude', e]),
    ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    if (r.status !== 0) {
      if (r.status === 3) pyBudgetExceeded = true
      console.error(`scan.py failed (continuing with TS/JS only): ${(r.stderr || '').slice(0, 500)}`)
    } else if (r.stdout.trim()) {
      const parsed = JSON.parse(r.stdout)
      const list = Array.isArray(parsed) ? parsed : parsed.elements ?? []
      for (const e of list) {
        if (excluded(e.file || '', DEFAULT_IGNORE_DIRS, gitignore, args.exclude)) continue
        if (args.include.length) {
          const rel = e.file || ''
          const base = rel.split('/').pop()
          const matched = args.include.some((g) => {
            const rx = globToRegExp(g)
            return rx.test(rel) || rx.test(base)
          })
          if (!matched) continue
        }
        if (!args.includeTests && TEST_RE.test(e.file || '')) continue
        pyElements.push(e)
      }
    }
  } catch (e) {
    console.error(`scan.py spawn failed (continuing with TS/JS only): ${String(e).slice(0, 200)}`)
  }
}

// P2b: infra + actor proposals (stdlib only, YAML via line-regex — no pyyaml dep).
// Never auto-added to the model; the labeling step promotes/drops each.
const LIB_SIGNALS = [
  ['aiokafka', 'container', 'Kafka Message Broker', 'Apache Kafka'],
  ['mlflow', 'container', 'MLflow Tracking Server', 'MLflow'],
  ['prometheus_client', 'container', 'Prometheus', 'Prometheus TSDB'],
  ['boto3', 'database', 'S3 Artifact Store', 'S3'],
  ['psycopg2', 'database', 'Postgres Database', 'PostgreSQL'],
  ['sqlalchemy', 'database', 'Relational Database', 'SQL'],
  ['redis', 'database', 'Redis Cache', 'Redis'],
  ['celery', 'container', 'Task Queue Workers', 'Celery'],
  ['mongoose', 'database', 'MongoDB', 'MongoDB'],
  ['typeorm', 'database', 'SQL Database', 'TypeORM'],
  ['prisma', 'database', 'SQL Database', 'Prisma'],
]
// Java imports are dotted package names, so they match by prefix instead of first segment.
const JAVA_LIB_SIGNALS = [
  ['org.apache.kafka', 'container', 'Kafka Message Broker', 'Apache Kafka'],
  ['org.springframework.kafka', 'container', 'Kafka Message Broker', 'Apache Kafka'],
  ['org.springframework.amqp', 'container', 'RabbitMQ Broker', 'RabbitMQ'],
  ['com.rabbitmq', 'container', 'RabbitMQ Broker', 'RabbitMQ'],
  ['jakarta.persistence', 'database', 'Relational Database', 'JPA'],
  ['javax.persistence', 'database', 'Relational Database', 'JPA'],
  ['org.springframework.data.jpa', 'database', 'Relational Database', 'JPA'],
  ['org.springframework.jdbc', 'database', 'Relational Database', 'JDBC'],
  ['org.springframework.data.redis', 'database', 'Redis Cache', 'Redis'],
  ['redis.clients.jedis', 'database', 'Redis Cache', 'Redis'],
  ['io.lettuce', 'database', 'Redis Cache', 'Redis'],
  ['org.springframework.data.mongodb', 'database', 'MongoDB', 'MongoDB'],
  ['com.mongodb', 'database', 'MongoDB', 'MongoDB'],
  ['software.amazon.awssdk.services.s3', 'database', 'S3 Artifact Store', 'S3'],
  ['com.amazonaws.services.s3', 'database', 'S3 Artifact Store', 'S3'],
]
/** Detect infrastructure containers, external actors, and client-lib proposals from repo manifests. */
function scanInfra(root, o, gitignore, allImports, routes, javaImports = []) {
  const proposals = []
  const seenTitles = new Set()
  const push = (p) => {
    if (!seenTitles.has(p.title)) {
      seenTitles.add(p.title)
      proposals.push(p)
    }
  }
  // 1. k8s manifests + compose + prometheus configs via line-regex.
  // Start at the repo root only: seeded subdirectories bypass --exclude and
  // .gitignore and would count each file twice.
  const stack = [root]
  const yamlFiles = []
  while (stack.length) {
    const dir = stack.pop()
    let entries
    try {
      entries = readdirSync(dir)
    } catch {
      continue
    }
    for (const e of entries) {
      const full = join(dir, e)
      const rel = relative(root, full).replace(/\\/g, '/')
      let st
      try {
        st = lstatSync(full)
      } catch {
        continue
      }
      if (st.isSymbolicLink()) continue
      if (st.isDirectory()) { if (!excluded(rel, DEFAULT_IGNORE_DIRS, gitignore, o.exclude, true)) stack.push(full) }
      else if (/\.(ya?ml)$/.test(e) && !excluded(rel, DEFAULT_IGNORE_DIRS, gitignore, o.exclude)) {
        yamlFiles.push({ full, rel })
      }
    }
  }
  for (const { full, rel } of yamlFiles.slice(0, 200)) {
    let src
    try {
      src = readFileSync(full, 'utf8')
    } catch {
      continue
    }
    const kind = (/^kind:\s*(\S+)/m.exec(src) || [])[1]
    const name = (/^metadata:\s*\n(?:.*\n)*?^\s*name:\s*(\S+)/m.exec(src) || [])[1]
    const image = (/image:\s*(\S+)/m.exec(src) || [])[1]
    if (/prometheus\.ya?ml$/.test(rel)) {
      const jobs = [...src.matchAll(/job_name:\s*['"]?([\w-]+)['"]?/g)].map((m) => m[1])
      for (const j of jobs) {
        push({
          kind: 'container',
          title: `Prometheus job ${j}`,
          technology: 'Prometheus',
          source: rel,
          reason: `prometheus scrape job ${j}`,
        })
      }
      push({
        kind: 'container',
        title: 'Prometheus',
        technology: 'Prometheus TSDB',
        source: rel,
        reason: 'prometheus scrape config',
      })
    } else if (kind && name && /Deployment|StatefulSet|DaemonSet|Service/.test(kind)) {
      push({
        kind: kind === 'Service' ? 'container' : 'container',
        title: name,
        technology: image || kind,
        source: rel,
        reason: `k8s ${kind} ${name}`,
      })
    } else if (/docker-compose|compose\.ya?ml/.test(rel) && /(^|\n)services:/.test(src)) {
      // Only the top-level `services:` block: volumes/networks sections list
      // similarly-indented names that are not runnable services.
      const names = []
      const lines = src.split('\n')
      let inServices = false
      for (const line of lines) {
        if (/^services:\s*$/.test(line)) {
          inServices = true
          continue
        }
        if (inServices && /^[^ \t#]/.test(line)) break // next top-level key
        const s = inServices && /^ {2}([\w][\w-]*):\s*(#.*)?$/.exec(line)
        if (s) names.push(s[1])
      }
      for (const name of names) {
        if (/[-_]data$/.test(name)) continue // named volumes, not services
        push({
          kind: 'container',
          title: name,
          technology: 'Docker Compose service',
          source: rel,
          reason: `compose service ${name}`,
        })
      }
    }
  }
  // 2. Client-library signals from collected imports.
  const libs = new Set(allImports.map((s) => s.split('.')[0].split('/').pop()))
  for (const [lib, kind, title, tech] of LIB_SIGNALS) {
    if (libs.has(lib)) {
      push({ kind, title, technology: tech, source: `client-lib:${lib}`, reason: `code imports ${lib}` })
    }
  }
  for (const [prefix, kind, title, tech] of JAVA_LIB_SIGNALS) {
    if (javaImports.some((s) => s === prefix || s.startsWith(`${prefix}.`))) {
      push({
        kind,
        title,
        technology: tech,
        source: `client-lib:${prefix.replace(/\./g, '-')}`,
        reason: `code imports ${prefix}`,
      })
    }
  }
  // 3. HTTP routes imply an external client actor (promote/drop at labeling).
  if (routes.length) {
    push({
      kind: 'person',
      title: 'Client',
      technology: '',
      source: routes[0].file,
      reason: `HTTP routes detected (${routes.length}, e.g. ${routes[0].route})`,
    })
  }
  return { proposals, yamlFiles: yamlFiles.length }
}

// Merge: file parents + symbol children; emit.mjs assigns final FQNs.
const tsAllImports = elements.flatMap((e) => e.rawAllImports ?? [])
const routes = [
  ...elements.filter((e) => e.route).map((e) => ({ route: e.route, file: e.file })),
  ...pyElements.filter((e) => e.route).map((e) => ({ route: e.route, file: e.file })),
]
const { proposals, yamlFiles } = scanInfra(
  args.root,
  args,
  gitignore,
  [
    ...tsAllImports,
    ...pyElements.flatMap((e) => e.rawImports ?? []),
  ],
  routes,
  javaParsed.flatMap((p) => p.imports.map((i) => i.name)),
)
const out = {
  elements: [
    ...elements.map((e) => ({
      fqn: '',
      kind: 'component',
      title: e.title,
      file: e.file,
      lang: e.lang ?? 'ts',
      symbol: e.symbol ?? null,
      symbolKind: e.symbolKind ?? null,
      line: e.line ?? 1,
      parent: e.parent ?? null,
      route: e.route ?? null,
      imports: [],
      calls: e.calls ?? [],
      extends: e.extends ?? [],
      technology: '',
      tags: ['autogenerated'],
      _module: e.module,
      _rawImports: e.rawImports,
      aliasImports: e.aliasImports ?? [],
      ...(e.barrelTargets ? { barrelTargets: e.barrelTargets } : {}),
    })),
    ...pyElements.map((e) => ({
      fqn: '',
      kind: 'component',
      title: e.title,
      file: e.file,
      lang: 'py',
      symbol: e.symbol ?? null,
      symbolKind: e.symbolKind ?? null,
      line: e.line ?? 1,
      parent: e.parent ?? null,
      route: e.route ?? null,
      imports: [],
      calls: e.calls ?? [],
      extends: e.extends ?? [],
      technology: '',
      tags: ['autogenerated'],
      _module: e.module ?? e.file,
      _rawImports: e.rawImports ?? [],
    })),
  ],
  proposals,
}

const json = JSON.stringify(out, null, 2)
if (args.out === '-' || !args.out) process.stdout.write(json + '\n')
else (await import('node:fs')).writeFileSync(args.out, json)
if (pyBudgetExceeded) process.exitCode = 3
console.error(
  `scan.mjs: ${
    files.filter((f) => !f.endsWith('.java')).length
  } ts/js files + ${javaParsed.length} java files + ${yamlFiles} yaml -> ${args.out}; proposals: ${proposals.length}`,
)
