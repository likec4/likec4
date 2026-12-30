#!/usr/bin/env node
// scan.mjs — node stdlib only. Walks TS/JS, Java and C#, extracts imports + titles, spawns scan.py once, merges to IR JSON.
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
const DEFAULT_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.java', '.cs'])
const TEST_RE =
  /(\.test\.|\.spec\.|__tests__|(^|\/)tests?\/|(^|\/)test_[^/]*\.(py|js|ts|mjs|cjs)$|_test\.(py|js|ts)$|_tests\.(py|js|ts)$|(^|\/)[^/]*(Test|Tests|IT)\.java$|(^|\/)src\/(?:test|[a-z][\w$]*Test)(?:[A-Z][\w$]*)?\/.*\.java$|(^|\/)[^/]*Tests?\.cs$|(^|\/)(?:[^/]*\.\w*)?(?:Tests?|Specs?)\/(?:[^/]+\/)*[^/]*\.cs$)/

const CS_GENERATED_RE =
  /(^|\/)(?:bin|obj)\/|\.g(?:\.i)?\.cs$|\.designer\.cs$|(^|\/)\d{14}_[^/]*\.cs$|ModelSnapshot\.cs$/i

/** Match `rel` against TEST_RE; a root named `src` keeps its name so Java source sets like `integrationTest/` still count. */
function isTestPath(root, rel) {
  return TEST_RE.test(basename(resolve(root)) === 'src' ? `src/${rel}` : rel)
}

/** Print CLI usage information for the scanner. */
function help() {
  console.log(`scan.mjs — scan TS/JS, Java and C# (+ Python via scan.py) to IR JSON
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
        // .NET build output and generated sources (obj/*.g.cs, *.Designer.cs, EF Core migrations) are not hand-written code.
        if (ext === '.cs' && CS_GENERATED_RE.test(rel)) continue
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
 * Measure the C# string or char literal whose opening quote is at `q`: returns
 * `[openLength, end, closeLength]`, `end` being the index after the literal. `$`/`@` prefixes before
 * `q` select interpolated and verbatim forms; interpolation holes may hold strings and braces of their own.
 */
function csLiteral(src, q) {
  if (src[q] === '\'') {
    let j = q + 1
    while (j < src.length && src[j] !== '\'' && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1
    return src[j] === '\'' ? [1, j + 1, 1] : [1, j, 0]
  }
  const prefix = /[$@]*$/.exec(src.slice(Math.max(0, q - 4), q))[0]
  const verbatim = prefix.includes('@')
  if (!verbatim && src.startsWith('"""', q)) {
    // Raw string literal: opened and closed by the same run of three or more quotes.
    let n = 3
    while (src[q + n] === '"') n++
    const end = src.indexOf('"'.repeat(n), q + n)
    return end === -1 ? [n, src.length, 0] : [n, end + n, n]
  }
  const interpolated = prefix.includes('$')
  let j = q + 1
  while (j < src.length) {
    const ch = src[j]
    if (ch === '"') {
      if (verbatim && src[j + 1] === '"') j += 2
      else return [1, j + 1, 1]
    } else if (ch === '\\' && !verbatim) j += 2
    else if (ch === '\n' && !verbatim) return [1, j, 0]
    else if (ch === '{' && interpolated) j = src[j + 1] === '{' ? j + 2 : csHoleEnd(src, j + 1)
    else j++
  }
  return [1, src.length, 0]
}

/** Return the index after the `}` that closes the interpolation hole whose content starts at `j`. */
function csHoleEnd(src, j) {
  for (let depth = 0; j < src.length;) {
    const ch = src[j]
    if (ch === '"' || ch === '\'') {
      j = csLiteral(src, j)[1]
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']') depth--
    else if (ch === '}' && depth-- === 0) return j + 1
    j++
  }
  return j
}

/**
 * Blank C# comments (and, with `strings`, the contents of regular, verbatim, interpolated, raw string
 * and char literals) with spaces, keeping newlines so line numbers stay aligned with the source. The `@` of a
 * verbatim identifier (`@event`) goes, as it is not part of the name.
 */
function maskCs(src, strings) {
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
    } else if (c === '"' || c === '\'') {
      const [open, end, close] = csLiteral(src, i)
      const body = src.slice(i + open, end - close)
      out += `${src.slice(i, i + open)}${strings ? blank(body) : body}${src.slice(end - close, end)}`
      i = end
    } else if (c === '@' && /[A-Za-z_]/.test(src[i + 1] ?? '')) {
      i++
    } else {
      out += c
      i++
    }
  }
  return out
}

/**
 * Keep one branch of each preprocessor conditional, the first that is not `#if false`, and blank the others
 * (keeping newlines): branches may each open a brace, and `#if false` may hold prose.
 */
function csFirstBranch(src) {
  // For each open `#if`, whether its kept branch is still to come, being read, or over.
  const stack = []
  return src.split('\n').map((line) => {
    const [, d, isFalse] = /^\s*#\s*(if|elif|else|endif)\b([\s(]*false\b)?/.exec(line) ?? []
    const branch = isFalse ? 'to come' : 'read'
    if (d === 'if') stack.push(branch)
    else if (d === 'endif') stack.pop()
    else if (d && stack.length) stack.push(stack.pop() === 'to come' ? branch : 'over')
    // Other directives (#region, #nullable, #pragma...) are blanked too, so they don't sit between a
    // declaration and the statement before it.
    const directive = /^\s*#\s*[a-z]+\b/.test(line)
    return directive || stack.some((state) => state !== 'read') ? ' '.repeat(line.length) : line
  }).join('\n')
}

const CS_CLOSING = { '(': ')', '[': ']', '{': '}', '<': '>' }

/**
 * Return the index of the bracket closing the `(`, `[`, `{` or `<` at `open` (or the end of the text). Inside
 * the first three, `<` may be an operator, so only a type argument list pairs nested `<`.
 */
function csGroupEnd(bare, open) {
  const closing = CS_CLOSING[bare[open]]
  for (let i = open + 1; i < bare.length; i++) {
    if (bare[i] === closing) return i
    if ('([{'.includes(bare[i]) || (closing === '>' && bare[i] === '<')) i = csGroupEnd(bare, i)
  }
  return bare.length - 1
}

/**
 * Split `text` at the separators outside brackets, read from `mask`, which has literals blanked. Set `types` for
 * lists of types and declarations, where `<...>` is a bracket too.
 */
function splitTopLevel(text, { mask = text, separator = ',', types = false } = {}) {
  const parts = []
  let start = 0
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === separator) {
      parts.push(text.slice(start, i))
      start = i + 1
    } else if ('([{'.includes(mask[i]) || (types && mask[i] === '<')) i = csGroupEnd(mask, i)
  }
  parts.push(text.slice(start))
  return parts
}

/** Read a plain, verbatim or interpolated string literal; interpolation holes show as `<expr>`. */
function csStringValue(arg) {
  const m = /^\s*(\$?@?|@\$)"((?:[^"]|"")*)"\s*$/.exec(arg ?? '')
  if (!m) return null
  if (!m[1].includes('$')) return m[2]
  return m[2].replace(/\{\{|\}\}|\{([^{}]*)\}/g, (s, e) => s === '{{' ? '{' : s === '}}' ? '}' : `<${e.trim()}>`)
}

/** The name `nameof(GetAsync)` or `nameof(OrdersController.GetAsync)` stands for. */
const csNameofValue = (arg) => /^\s*nameof\s*\(\s*(?:[\w.]+\.)?(\w+)\s*\)\s*$/.exec(arg)?.[1] ?? null

/** A constant such as `Routes.Item`, whose value is not looked up, shown as `<Routes.Item>`. */
function csConstantName(arg) {
  const constant = /^\s*([A-Za-z_][\w.]*)\s*$/.exec(arg)
  return constant ? `<${constant[1]}>` : null
}

/** The value of a constant string expression: literals, `nameof(...)` and constants, possibly joined by `+`. */
function csConstantString(expression) {
  const operands = splitTopLevel(expression, { mask: maskCs(expression, true), separator: '+' })
  const values = operands.map((x) => csStringValue(x) ?? csNameofValue(x) ?? csConstantName(x))
  return values.includes(null) ? null : values.join('')
}

const CS_MODIFIERS = new Set([
  'public',
  'private',
  'protected',
  'internal',
  'static',
  'async',
  'virtual',
  'override',
  'new',
  'sealed',
  'abstract',
  'extern',
  'unsafe',
  'partial',
  'readonly',
  'file',
  'required',
])

/** The attributes that route an action, with the HTTP verbs they allow; `[AcceptVerbs]` lists its own. */
const CS_ROUTING_VERBS = new Map([
  ['Route', []],
  ['AcceptVerbs', []],
  ['HttpGet', ['GET']],
  ['HttpPost', ['POST']],
  ['HttpPut', ['PUT']],
  ['HttpDelete', ['DELETE']],
  ['HttpPatch', ['PATCH']],
  ['HttpHead', ['HEAD']],
  ['HttpOptions', ['OPTIONS']],
])

/** Join an ASP.NET controller prefix and action template; `/` or `~/` makes the action template absolute. */
function csJoinRoute(prefix, template) {
  if (/^~?\//.test(template)) return template.replace(/^~?\/+/, '').replace(/\/$/, '')
  return [prefix, template].map((s) => (s ?? '').replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/')
}

/** Brace depth before each character of `bare` (comments and literals already masked). */
function csBraceDepths(bare) {
  const depth = new Int32Array(bare.length + 1)
  for (let i = 0, d = 0; i < bare.length; i++) {
    depth[i] = d
    if (bare[i] === '{') d++
    else if (bare[i] === '}') d = Math.max(0, d - 1)
  }
  return depth
}

/**
 * The source as the C# readers below use it: `code` keeps string contents, `bare` masks them too,
 * `depth` is the brace depth at each index, `at` gives an index's line and `blockEnd` the `}` closing a `{`.
 */
function csSource(src) {
  const code = maskCs(csFirstBranch(src), false)
  const bare = maskCs(csFirstBranch(src), true)
  const offs = lineOffsets(code)
  const depth = csBraceDepths(bare)
  const at = (index) => lineOf(offs, index) + 1
  const blockEnd = (brace) => {
    for (let j = brace + 1; j < bare.length; j++) if (bare[j] === '}' && depth[j] === depth[brace] + 1) return j
    return bare.length
  }
  return { code, bare, depth, at, blockEnd }
}

/** Namespaces: one file-scoped `namespace A.B;` or (nested) blocks `namespace A.B { ... }`. */
function csNamespaces({ bare, blockEnd }) {
  const fileScoped = (/^[ \t]*namespace\s+([\w.]+)\s*;/m.exec(bare) || [])[1] ?? ''
  const blocks = []
  for (const m of bare.matchAll(/(?:^|[^\w.])namespace\s+([\w.]+)\s*\{/g)) {
    const brace = m.index + m[0].length - 1
    blocks.push({ name: m[1], brace, close: blockEnd(brace) })
  }
  const enclosing = (index) => blocks.filter((b) => b.brace < index && index < b.close)
  const namespaceAt = (index) => fileScoped || enclosing(index).map((b) => b.name).join('.')
  const names = [...new Set([fileScoped, ...blocks.map((b) => namespaceAt(b.brace + 1))].filter(Boolean))]
  return { names, enclosing, namespaceAt }
}

function csUsings(bare) {
  const usings = []
  for (const m of bare.matchAll(
    /^[ \t]*(global\s+)?using\s+(static\s+)?(?:([A-Za-z_]\w*)\s*=\s*)?(?:global::)?([\w.]+)\s*(?:<[^;]*>)?\s*;/gm,
  )) {
    usings.push({ name: m[4], global: Boolean(m[1]), isStatic: Boolean(m[2]), alias: m[3] ?? null })
  }
  return usings
}

/**
 * A declaration starts a statement: only modifiers may sit between it and `;`, `{`, `}` or an attribute.
 * This keeps top-level statements (`foreach (var record in list)`) from reading as types.
 */
function csStartsStatement(bare, keyword) {
  let lead = bare.slice(Math.max(0, keyword - 300), keyword).trimEnd()
  for (let w; (w = /([A-Za-z_]\w*)$/.exec(lead)) && CS_MODIFIERS.has(w[1]);) {
    lead = lead.slice(0, -w[1].length).trimEnd()
  }
  return !lead || /[;{}\]]$/.test(lead)
}

/** Index of the `{` or `;` that ends a type header starting at `index`, skipping primary constructor parameters. */
function csHeaderEnd(bare, index) {
  let end = index
  for (let paren = 0; end < bare.length; end++) {
    if (bare[end] === '(') paren++
    else if (bare[end] === ')') paren--
    else if (paren === 0 && (bare[end] === '{' || bare[end] === ';')) break
  }
  return end
}

/** The names C# keywords stand for: `String` and `string` are the same type. */
const CS_KEYWORD_TYPES = new Map(Object.entries({
  Boolean: 'bool',
  Byte: 'byte',
  Char: 'char',
  Decimal: 'decimal',
  Double: 'double',
  Int16: 'short',
  Int32: 'int',
  Int64: 'long',
  Object: 'object',
  Single: 'float',
  String: 'string',
}))

/** One spelling for a type: `Dictionary< Api.Order, String >` → `Dictionary<Api.Order,string>`. */
function csTypeName(type) {
  return type.replace(/\w+\s*::\s*/g, '')
    .replace(/\w+/g, (word) => CS_KEYWORD_TYPES.get(word) ?? word)
    .replace(/\s+/g, ' ')
    .replace(/ ?([^\w ]) ?/g, '$1')
    .trim()
}

/** The types in a list such as `Order, Dictionary<Guid, int>`. */
const csTypeList = (list) => splitTopLevel(list, { types: true }).map(csTypeName).filter(Boolean)

/** The type arguments (or parameters) of the `<...>` that follows a name in `text`, if there is one. */
function csTypeArguments(text) {
  const open = text.indexOf('<')
  return open === -1 ? [] : csTypeList(text.slice(open + 1, csGroupEnd(text, open)))
}

/** A generic type's name with its number of type parameters: C# lets `Base` and `Base<T>` coexist. */
const csGenericName = (name, typeArgs) => typeArgs.length ? `${name}\`${typeArgs.length}` : name

/** A base type: `Api.Base<T, Guid>(size)` → `Api.Base` with its type arguments, those of its last part. */
function csBaseType(text) {
  const [type] = splitTopLevel(text, { separator: '(', types: true })
  const parts = splitTopLevel(type, { separator: '.', types: true })
  return { name: parts.map((part) => part.split('<')[0].trim()).join('.'), typeArgs: csTypeArguments(parts.at(-1)) }
}

/** Type parameters and base types of a type header: `<T>(int size) : Base<T>(size), IFoo where T : class`. */
function csTypeHeader(header) {
  const [unconstrained] = header.replace(/\b\w+::/g, '').split(/\bwhere\s+\w+\s*:/)
  const [declared, bases = ''] = splitTopLevel(unconstrained, { separator: ':', types: true })
  return {
    typeParams: /^\s*</.test(declared) ? csTypeArguments(declared) : [],
    bases: splitTopLevel(bases, { types: true }).map(csBaseType).filter((base) => base.name),
  }
}

/** The arguments of an attribute or call: `"x", Name = "y"` → a positional one and one named `Name`. */
function csArguments(code) {
  return splitTopLevel(code, { mask: maskCs(code, true) }).filter((arg) => arg.trim()).map((arg) => {
    const named = /^\s*(\w+)\s*(?::(?!:)|=(?!=))/.exec(arg)
    return { name: named?.[1] ?? null, value: arg.slice(named?.[0].length ?? 0) }
  })
}

/**
 * The attributes of the section `[...]` between `open` and `close`, named without namespace and `Attribute` suffix.
 * Those with another target than the declaration (`[return: ...]`, `[assembly: ...]`) are left out.
 */
function csSectionAttributes({ code, bare }, open, close) {
  if (/^\s*\w+\s*:(?!:)/.test(bare.slice(open + 1, close))) return []
  const parts = splitTopLevel(code.slice(open + 1, close), { mask: bare.slice(open + 1, close), types: true })
  return parts.map((part) => {
    const name = /^\s*(?:\w+\s*(?:\.|::)\s*)*(\w+)/.exec(part)?.[1] ?? ''
    const paren = part.indexOf('(')
    const args = paren === -1 ? [] : csArguments(part.slice(paren + 1, part.lastIndexOf(')')))
    return { name: name.replace(/(?<=.)Attribute$/, ''), args, index: open }
  })
}

/** Read the attribute sections that start at `i`; `end` is where the declaration they belong to goes on. */
function csReadAttributes(cs, i) {
  const attributes = []
  for (;; i++) {
    while (/\s/.test(cs.bare[i] ?? '')) i++
    if (cs.bare[i] !== '[') return { attributes, end: i }
    const close = csGroupEnd(cs.bare, i)
    attributes.push(...csSectionAttributes(cs, i, close))
    i = close
  }
}

/** Where the last declaration in `bare` between `from` and `to` starts: after a `;`, `{` or `}` outside brackets. */
function csDeclarationStart(bare, from, to) {
  let start = from
  for (let i = from; i < to; i++) {
    if (bare[i] === '(' || bare[i] === '[') i = csGroupEnd(bare, i)
    else if (';{}'.includes(bare[i])) start = i + 1
  }
  return start
}

/** Parameter types of a method, to tell an override from an overload. */
function csParameterTypes(params) {
  return splitTopLevel(params, { types: true }).filter((param) => param.trim()).map((param) => {
    const { end } = csReadAttributes({ code: param, bare: param }, 0)
    const typeAndName = param.slice(end).split('=')[0].replace(
      /^(?:(?:params|this|scoped|ref|out|in|readonly)\s+)+/,
      '',
    )
    return csTypeName(typeAndName.replace(/\w+\s*$/, ''))
  })
}

/** The method whose parameters open at `paren`, when the text of its declaration so far reads as one. */
function csMethodHead(bare, start, paren) {
  const head = bare.slice(start, paren)
  const { 1: name, 2: typeParams, index } = /(\w+)\s*(<[^()]*>)?\s*$/.exec(head) ?? {}
  // `public (int, string) Pair()`: the first parenthesis is a tuple return type, after modifiers only.
  if (!name || head.match(/\w+/g).every((word) => CS_MODIFIERS.has(word))) return null
  const beforeName = head.slice(0, index)
  const has = (word) => new RegExp(`\\b${word}\\b`).test(beforeName)
  return {
    name,
    index: paren,
    params: csParameterTypes(bare.slice(paren + 1, csGroupEnd(bare, paren))),
    // Only public instance methods can be actions; nested types and delegates have parentheses too.
    candidate: has('public') && !typeParams && !has('(?:static|class|struct|record|delegate|operator)'),
    abstract: has('abstract'),
    overrides: has('override'),
    returnsVoid: has('void'),
  }
}

/** Read the type member that starts at `start`: its attributes, the method it declares, if any, and its last index. */
function csReadMember(cs, start) {
  const { bare } = cs
  const { attributes, end: declaration } = csReadAttributes(cs, start)
  // An operator's symbol (`operator <(`) is neither a bracket nor the start of an initializer.
  const operator = /^[^;{}()=]*\boperator\b[^(]*/.exec(bare.slice(declaration, declaration + 300))
  let method = null
  let expression = false
  let i = declaration + (operator?.[0].length ?? 0)
  for (; i < bare.length && bare[i] !== ';' && bare[i] !== '}'; i++) {
    if (bare[i] === '=') expression = true
    if (bare[i] === '(' && !expression) method ??= csMethodHead(bare, declaration, i)
    const body = bare[i] === '{' && !expression
    if ('([{'.includes(bare[i]) || (bare[i] === '<' && !expression)) i = csGroupEnd(bare, i)
    if (body) break
  }
  return { method: method && { ...method, attributes }, end: i }
}

/** The methods of a class that can be actions, or that take an inherited action away. */
function csMethods(cs, type) {
  const methods = []
  for (let i = type.brace + 1; type.brace !== -1 && i < type.close;) {
    const { method, end } = csReadMember(cs, i)
    if (method?.candidate && method.name !== type.name) {
      const routing = method.attributes.find((a) => CS_ROUTING_VERBS.has(a.name))
      methods.push({ ...method, line: cs.at(routing?.index ?? method.index) })
    }
    i = end + 1
  }
  return methods
}

/** Top-level types of each namespace (nested types belong to their outer type). */
function csTypes(cs, namespaces) {
  const { bare, depth, at, blockEnd } = cs
  const types = []
  let prevClose = 0
  const typeRe = /(?:^|[^\w.])(class|interface|struct|enum|record(?:\s+(?:class|struct))?)\s+([A-Za-z_]\w*)/g
  for (const m of bare.matchAll(typeRe)) {
    const keyword = m.index + (/^[^\w.]/.test(m[0]) ? 1 : 0)
    const index = m.index + m[0].length - m[2].length
    // `where T : class` constraints are not declarations; nested types belong to their outer type.
    if (m[2] === 'where' || depth[index] !== namespaces.enclosing(index).length || index < prevClose) continue
    if (!csStartsStatement(bare, keyword)) continue
    const end = csHeaderEnd(bare, index)
    const brace = bare[end] === '{' ? end : -1
    const close = brace === -1 ? end : blockEnd(brace)
    const { attributes, end: modifiers } = csReadAttributes(cs, csDeclarationStart(bare, prevClose, keyword))
    prevClose = close
    const type = {
      name: m[2],
      ns: namespaces.namespaceAt(index),
      line: at(index),
      brace,
      close,
      isClass: /^(?:class|record(?:\s+class)?)$/.test(m[1]),
      abstract: /\babstract\b/.test(bare.slice(modifiers, keyword)),
      attributes,
      ...csTypeHeader(bare.slice(index + m[2].length, end)),
    }
    types.push({ ...type, methods: type.isClass ? csMethods(cs, type) : [] })
  }
  return types
}

const csJoinPath = (...parts) => parts.map((x) => x.replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/')

/** The string literal that is the first argument of the call whose parentheses are at `open` and `end`. */
function csLiteralArg({ code, bare }, open, end) {
  return csStringValue(splitTopLevel(code.slice(open + 1, end), { mask: bare.slice(open + 1, end) })[0])
}

/**
 * The route prefix of the receiver that ends at `endIndex`: a MapGroup variable, or a chain of calls in which
 * MapGroup adds its prefix and .WithTags(...)/.RequireAuthorization() pass it through.
 */
function csReceiverPrefix(cs, groups, endIndex) {
  const { bare } = cs
  let j = endIndex
  while (/\s/.test(bare[j] ?? '')) j--
  if (bare[j] === ')') {
    let k = j
    for (let depthP = 0; k >= 0; k--) {
      if (bare[k] === ')') depthP++
      else if (bare[k] === '(' && --depthP === 0) break
    }
    const call = /\.\s*([A-Za-z_]\w*)\s*(?:<[^<>()]*>)?\s*$/.exec(bare.slice(Math.max(0, k - 200), k))
    if (!call) return ''
    const dot = k - call[0].length
    return call[1] === 'MapGroup'
      ? csJoinPath(csReceiverPrefix(cs, groups, dot - 1), csLiteralArg(cs, k, j) ?? '')
      : csReceiverPrefix(cs, groups, dot - 1)
  }
  const id = /([A-Za-z_]\w*)$/.exec(bare.slice(Math.max(0, j - 100), j + 1))
  return id ? groups.get(id[1]) ?? '' : ''
}

/** The HTTP verbs in a list: `"GET", "HEAD"`, `[HttpMethods.Get, Verbs.Head]` or `HttpVerbs.Get | HttpVerbs.Head`. */
function csVerbs(list = '') {
  const verbs = [...list.matchAll(/"([^"]+)"|\.(Get|Post|Put|Delete|Patch|Head|Options)\b/gi)].map((m) => m[1] ?? m[2])
  return [...new Set(verbs.map((verb) => verb.toUpperCase()))]
}

/**
 * Minimal APIs: app.MapGet("/x", ...), group.MapPost(...), with MapGroup prefixes (variables or chained).
 * A group's prefix always applies, even to a pattern that starts with `/`.
 */
function csMinimalRoutes(cs) {
  const { code, bare, at } = cs
  const routes = []
  const groups = new Map()
  for (const m of bare.matchAll(/\.\s*Map(Get|Post|Put|Delete|Patch|Methods|Group)\s*\(/g)) {
    const open = m.index + m[0].length - 1
    const end = closeParen(bare, open)
    // Only a literal pattern: helpers like `group.MapGet(Handler)` or `builder.MapGet(pattern, ...)` serve no fixed route.
    const template = csLiteralArg(cs, open, end)
    if (template === null) continue
    const path = csJoinPath(csReceiverPrefix(cs, groups, m.index - 1), template)
    if (m[1] === 'Group') {
      const assigned = /([A-Za-z_]\w*)\s*=\s*[^;=]*$/.exec(bare.slice(Math.max(0, m.index - 300), m.index))
      if (assigned) groups.set(assigned[1], path)
      continue
    }
    const verb = m[1] === 'Methods'
      ? csVerbs(csArguments(code.slice(open + 1, end))[1]?.value).join(',') || 'ALL'
      : m[1].toUpperCase()
    const route = `${verb} /${path}`
    routes.push({ name: route, kind: 'route', line: at(m.index), route, verb, minimal: true })
  }
  return routes
}

/** Capitalized identifiers the file mentions, and dotted names, for resolving references to other files' types. */
function csReferences(bare) {
  const body = bare.replace(/^[ \t]*(?:global\s+)?(?:using\s+(?:static\s+)?[\w.=\s<>,:]*|namespace\s+[\w.]+\s*);/gm, '')
    .replace(/(?:^|[^\w.])namespace\s+[\w.]+/g, ' ')
  // Identifiers in `a.B` position are members, not types; ALL_CAPS tokens are constants.
  const refs = new Set((body.match(/(?<![\w.])[A-Z]\w*/g) || []).filter((r) => !/^[A-Z][A-Z0-9_]+$/.test(r)))
  const qualified = new Set(body.match(/(?<![\w.])[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+/g) || [])
  return { refs, qualified }
}

/**
 * Extract namespaces, using directives, top-level types (with the attributes, base types and public methods
 * csControllerRoutes reads routes from, across files), minimal API routes and referenced type names from C# source.
 */
function extractCs(src) {
  const cs = csSource(src)
  const namespaces = csNamespaces(cs)
  const types = csTypes(cs, namespaces)
  const { refs, qualified } = csReferences(cs.bare)
  return {
    namespaces: namespaces.names,
    usings: csUsings(cs.bare),
    types,
    symbols: types.map((t) => ({
      name: t.name,
      kind: 'class',
      line: t.line,
      extends: t.bases.map((base) => base.name.split('.').pop()),
    })),
    minimalRoutes: csMinimalRoutes(cs),
    refs,
    qualified,
  }
}

/** A C# type's key: its full name within its project, so that two services can reuse a namespace. */
const csTypeKey = (project, ns, name) => `${project ?? ''}:${ns ? `${ns}.${name}` : name}`

/** The `global using`s of each project (the nearest .csproj): they apply to all its files. */
function csGlobalUsings(parsed) {
  const globals = new Map()
  for (const p of parsed) {
    for (const u of p.usings.filter((x) => x.global)) {
      if (!globals.has(p.project)) globals.set(p.project, [])
      globals.get(p.project).push(u)
    }
  }
  return globals
}

/**
 * Every C# type by project and full name, joining partial declarations: their attributes, bases and methods add up,
 * and each method remembers the file it is declared in. Also the types that share a name in different namespaces.
 */
function csTypeIndex(parsed) {
  const globals = csGlobalUsings(parsed)
  const types = new Map()
  const byName = new Map()
  for (const p of parsed) {
    const usings = [...p.usings, ...(globals.get(p.project) ?? [])]
    const imports = usings.filter((u) => !u.alias && !u.isStatic).map((u) => u.name)
    for (const t of p.types) {
      const genericName = csGenericName(t.name, t.typeParams)
      const key = csTypeKey(p.project, t.ns, genericName)
      const part = { ...t, imports, methods: t.methods.map((method) => ({ ...method, file: p.rel })) }
      const known = types.get(key)
      if (known) {
        for (const list of ['attributes', 'bases', 'methods', 'imports']) known[list] = [...known[list], ...part[list]]
        known.abstract ||= t.abstract
        continue
      }
      const fullName = t.ns ? `${t.ns}.${genericName}` : genericName
      const type = { ...part, fullName, project: p.project, file: p.rel }
      types.set(key, type)
      byName.set(genericName, [...(byName.get(genericName) ?? []), type])
    }
  }
  return { types: [...types.values()], byName }
}

/**
 * The type a base name (`OrdersController` or `V1.OrdersController`) refers to from the type `derived`: in its
 * namespace or an enclosing one, then in a namespace its file imports, in its own project first; else a scanned
 * type whose full name ends with that name, again in its own project first. A type never derives from itself, so
 * `V2.OrdersController : V1.OrdersController` finds the other one.
 */
function csResolveBase(index, derived, name) {
  const { ns, project, imports } = derived
  const namesakes = (index.byName.get(name.split('.').pop()) ?? []).filter((type) => type !== derived)
  const closest = (types) => types.find((type) => type.project === project) ?? types[0]
  const scopes = [ns]
  while (scopes.at(-1)) scopes.push(scopes.at(-1).slice(0, Math.max(0, scopes.at(-1).lastIndexOf('.'))))
  for (const scope of [...scopes, ...imports]) {
    const fullName = scope ? `${scope}.${name}` : name
    const found = closest(namesakes.filter((type) => type.fullName === fullName))
    if (found) return found
  }
  return closest(namesakes.filter((type) => type.fullName.endsWith(`.${name}`)))
}

/** Put type arguments in place of the type parameters they fill in: `List<T>` → `List<Order>`. */
const csFillIn = (type, typeArgs) => type.replace(/\w+/g, (word) => typeArgs.get(word) ?? word)

/** The scanned class that `link` of a class chain derives from, with the type arguments its parameters stand for. */
function csBaseLink(index, link) {
  for (const base of link.type.bases) {
    const type = csResolveBase(index, link.type, csGenericName(base.name, base.typeArgs))
    if (!type?.isClass) continue
    const typeArgs = base.typeArgs.map((arg) => csFillIn(arg, link.typeArgs))
    return { type, typeArgs: new Map(type.typeParams.map((param, i) => [param, typeArgs[i]])) }
  }
  return null
}

/** A class and its scanned base classes, nearest first. */
function csClassChain(index, type) {
  const chain = []
  for (let link = { type, typeArgs: new Map() }; link; link = csBaseLink(index, link)) {
    if (chain.some((known) => known.type === link.type)) break
    chain.push(link)
  }
  return chain
}

/** The attributes called `name` of the nearest class of the chain that has some: attributes are inherited. */
function csInheritedAttributes(chain, name) {
  const attributesOf = ({ type }) => type.attributes.filter((a) => a.name === name)
  return chain.map(attributesOf).find((attributes) => attributes.length) ?? []
}

/** A string argument of an attribute: the one called `name`, else the first one without a name. */
function csStringArgument(attribute, name) {
  const { args } = attribute
  const arg = args.find((x) => x.name === name) ?? args.find((x) => x.name === null)
  return arg ? csConstantString(arg.value) : null
}

/** The verbs and the template of a routing attribute; a silent one only restricts the verbs of other routes. */
function csRouteOf({ name, args }) {
  const listsVerbs = name === 'AcceptVerbs'
  const unnamed = args.filter((x) => x.name === null).map((x) => x.value).join()
  const template = listsVerbs
    ? csStringArgument({ args: args.filter((x) => x.name === 'Route') }, 'Route')
    : csStringArgument({ args }, 'template')
  const named = args.some((x) => x.name === 'Name' || x.name === 'Order')
  return {
    verbs: listsVerbs ? csVerbs(unnamed) : CS_ROUTING_VERBS.get(name),
    template,
    silent: name !== 'Route' && template === null && !named,
  }
}

const csRoutesOf = (method) => method.attributes.filter((a) => CS_ROUTING_VERBS.has(a.name)).map(csRouteOf)

const csWithoutNamespaces = (type) => type.replace(/\w+\./g, '')
const csWithoutNullable = (type) => type.replaceAll('?', '')

/** How an override may spell the parameter types of the method it overrides, the closest spelling first. */
const CS_SPELLINGS = [
  (type) => type,
  csWithoutNamespaces,
  csWithoutNullable,
  (type) => csWithoutNullable(csWithoutNamespaces(type)),
]

/**
 * The declarations of the method that `method` overrides, among the `inherited` ones: same parameter types, else the
 * same but for namespaces or nullable references (`string?`), else the only overload with as many parameters.
 */
function csOverridden(method, inherited) {
  if (!method.overrides) return null
  const nearest = (declarations) => declarations.at(-1)
  const candidates = inherited.filter((declarations) => {
    const { name, params } = nearest(declarations)
    return name === method.name && params.length === method.params.length
  })
  for (const spell of CS_SPELLINGS) {
    const signature = ({ params }) => spell(params.join())
    const overridden = candidates.findLast((x) => signature(nearest(x)) === signature(method))
    if (overridden) return overridden
  }
  return candidates.length === 1 ? candidates[0] : null
}

/**
 * The public methods a class has, inherited ones included, each as the list of its declarations: the first one, then
 * its overrides. Those the class declares come first, then those of its nearest base. A method hidden with `new` stays,
 * as ASP.NET Core serves it too.
 */
function csPublicMethods(chain) {
  let methods = []
  for (const [level, { type, typeArgs }] of [...chain.entries()].reverse()) {
    for (const declared of type.methods) {
      const method = { ...declared, level, params: declared.params.map((param) => csFillIn(param, typeArgs)) }
      const overridden = csOverridden(method, methods)
      methods = [...methods.filter((x) => x !== overridden), [...(overridden ?? []), method]]
    }
  }
  return methods.sort((a, b) => a.at(-1).level - b.at(-1).level)
}

/**
 * The action a method is, from its declarations, or null. As in ASP.NET Core, `[NonAction]` and `[ActionName]` are
 * inherited by overrides, and an override without routing attributes takes those of the first declaration.
 */
function csAction(declarations) {
  const method = declarations.at(-1)
  const attributes = declarations.toReversed().flatMap((declaration) => declaration.attributes)
  if (method.abstract || attributes.some((a) => a.name === 'NonAction')) return null
  // `void Dispose()` implements IDisposable, even when the interface that brings it in is not scanned.
  if (method.name === 'Dispose' && method.returnsVoid && !method.params.length) return null
  const ownRoutes = csRoutesOf(method)
  const routes = ownRoutes.length ? ownRoutes : csRoutesOf(declarations[0])
  // The base of this override is not scanned: likely a framework method, such as `OnActionExecuting`.
  if (declarations[0].overrides && !routes.length) return null
  const renamed = attributes.find((a) => a.name === 'ActionName')
  return {
    ...method,
    routes,
    actionName: (renamed && csStringArgument(renamed, 'name')) ?? method.name.replace(/(.)Async$/, '$1'),
  }
}

/**
 * The verbs and template of each route of an action. Silent attributes (`[HttpGet]`) restrict the verbs of a
 * `[Route]`; without one, they make a route of their own, on the controller's template.
 */
function csSelectors(routes) {
  const silentVerbs = [...new Set(routes.filter((r) => r.silent).flatMap((r) => r.verbs))]
  const templated = routes.filter((r) => !r.silent)
  const joined = templated.map((r) => ({ template: r.template, verbs: r.verbs.length ? r.verbs : silentVerbs }))
  const silentIsJoined = !silentVerbs.length || templated.some((r) => !r.verbs.length)
  return joined.length && silentIsJoined ? joined : [...joined, { template: null, verbs: silentVerbs }]
}

/**
 * The routes of one action, under each controller `[Route]`. Without any template, routing is conventional,
 * `{controller}/{action}` by default. An absolute template (`/x` or `~/x`) ignores the controller's.
 */
function csActionRoutes(controller, action) {
  const tokens = new Map([
    ['controller', controller.routeName],
    ['action', action.actionName],
    ['area', controller.area],
  ])
  const expand = (template) =>
    template.replace(/\[(controller|action|area)\]/gi, (token, name) => tokens.get(name.toLowerCase()) ?? token)
  const { prefixes } = controller
  return csSelectors(action.routes).flatMap(({ template, verbs }) => {
    const conventional = !prefixes.length && template === null
    const paths = conventional
      ? ['[controller]/[action]']
      : (prefixes.length ? prefixes : ['']).map((prefix) => csJoinRoute(prefix, template ?? ''))
    const verb = verbs.join(',') || 'ALL'
    return paths.map((path) => ({ name: action.name, kind: 'route', route: `${verb} /${expand(path)}`, verb }))
  })
}

/** What a class serves as a controller: its actions, `[Route]` templates and the values of route tokens, or null. */
function csController(index, type) {
  // ASP.NET Core never registers abstract or open generic classes as controllers.
  if (!type.isClass || type.abstract || type.typeParams.length) return null
  const chain = csClassChain(index, type)
  const actions = csPublicMethods(chain).map(csAction).filter(Boolean)
  if (csInheritedAttributes(chain, 'NonController').length) return null
  if (!csIsController(chain) && !actions.some((action) => action.routes.length)) return null
  const [area] = csInheritedAttributes(chain, 'Area')
  return {
    actions,
    routeName: type.name.replace(/(.)Controller$/i, '$1'),
    area: area && csStringArgument(area, 'areaName'),
    prefixes: csInheritedAttributes(chain, 'Route').map((a) => csStringArgument(a, 'template') ?? ''),
  }
}

/** Whether a class is a controller by its name, by an attribute or by a base class of ASP.NET Core. */
function csIsController(chain) {
  const has = (attribute) => csInheritedAttributes(chain, attribute).length > 0
  const bases = chain.flatMap(({ type }) => type.bases.map((base) => base.name.split('.').pop()))
  return /controller$/i.test(chain[0].type.name) || has('Controller') || has('ApiController')
    || bases.includes('ControllerBase') || bases.includes('Controller')
}

/**
 * Turn the controllers of all C# files into route symbols (per file, keyed by file path). An inherited action is
 * reported on the controller that serves it, others where they are declared. An action's name and route show once.
 */
function csControllerRoutes(parsed) {
  const index = csTypeIndex(parsed)
  const out = new Map(parsed.map((p) => [p.rel, []]))
  for (const type of index.types) {
    const controller = csController(index, type)
    const seen = new Set()
    for (const action of controller?.actions ?? []) {
      const { file, line } = action.level === 0 ? action : type
      for (const route of csActionRoutes(controller, action)) {
        const id = `${route.name} ${route.route}`
        if (!seen.has(id)) out.get(file).push({ ...route, line })
        seen.add(id)
      }
    }
  }
  return out
}

/**
 * Resolve C# using directives, aliases, `using static`, enclosing-namespace and qualified references
 * to the scanned files that declare the referenced types. Framework and library types are skipped.
 */
function resolveCs(parsed) {
  const typeIndex = new Map()
  for (const p of parsed) {
    for (const t of p.types) {
      const fqn = t.ns ? `${t.ns}.${t.name}` : t.name
      if (!typeIndex.has(fqn)) typeIndex.set(fqn, [])
      if (!typeIndex.get(fqn).includes(p.rel)) typeIndex.get(fqn).push(p.rel)
    }
  }
  const shared = (a, b) => {
    const x = a.split('/'), y = b.split('/')
    let n = 0
    while (n < x.length && x[n] === y[n]) n++
    return n
  }
  // Partial types and duplicate project copies: prefer the file itself, then the closest path, then the
  // first path in sort order, so the result doesn't depend on the order the file system lists files in.
  const closer = (f, best, from) =>
    shared(f, from) > shared(best, from) || (shared(f, from) === shared(best, from) && f < best)
  const pick = (fqn, from) => {
    const files = typeIndex.get(fqn)
    if (!files) return null
    if (files.includes(from)) return from
    return files.reduce((best, f) => closer(f, best, from) ? f : best)
  }
  const globals = csGlobalUsings(parsed)
  const out = new Map()
  for (const p of parsed) {
    const deps = new Set()
    const add = (hit) => hit && hit !== p.rel && deps.add(hit)
    const usings = [...p.usings.filter((u) => !u.global), ...(globals.get(p.project) ?? [])]
    // C# looks in the enclosing namespaces (innermost first), then in the imported namespaces.
    const chain = new Set()
    for (const ns of p.namespaces) {
      for (let n = ns; n; n = n.includes('.') ? n.slice(0, n.lastIndexOf('.')) : '') chain.add(n)
    }
    const scopes = [...chain, '', ...usings.filter((u) => !u.alias && !u.isStatic).map((u) => u.name)]
    const aliases = new Map(usings.filter((u) => u.alias).map((u) => [u.alias, u.name]))
    for (const u of usings) if (u.isStatic) add(pick(u.name, p.rel))
    const find = (name) => {
      if (aliases.has(name)) return pick(aliases.get(name), p.rel)
      for (const s of scopes) {
        const hit = pick(s ? `${s}.${name}` : name, p.rel)
        if (hit) return hit
      }
      return null
    }
    for (const r of p.refs) add(find(r))
    for (const q of p.qualified) {
      const segs = q.split('.')
      // `Outer.Inner` or `Ns.Type.Member`: try the longest prefix that names a known type.
      for (let k = segs.length; k >= 1; k--) {
        const [head, ...rest] = segs.slice(0, k)
        const base = aliases.get(head) ?? null
        const hit = base
          ? pick([base, ...rest].join('.'), p.rel)
          : [...chain, ''].map((s) => pick([s, ...segs.slice(0, k)].filter(Boolean).join('.'), p.rel)).find(Boolean)
        if (hit) {
          add(hit)
          break
        }
      }
    }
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

const csProjects = new Map()
/** Return the root-relative directory of the nearest `.csproj` above `dir` ('' when there is none). */
function csProject(root, dir) {
  if (!csProjects.has(dir)) {
    let found = ''
    try {
      found = readdirSync(dir).some((e) => e.endsWith('.csproj')) ? relative(root, dir).replace(/\\/g, '/') || '.' : ''
    } catch { /* unreadable -> no project */ }
    const parent = dirname(dir)
    csProjects.set(
      dir,
      found || (relative(root, parent).startsWith('..') || parent === dir ? '' : csProject(root, parent)),
    )
  }
  return csProjects.get(dir)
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
const csParsed = []
for (const full of files) {
  const rel = relative(args.root, full).replace(/\\/g, '/')
  if (rel.endsWith('.cs')) {
    let parsed = {
      namespaces: [],
      usings: [],
      types: [],
      symbols: [],
      controllers: [],
      minimalRoutes: [],
      refs: new Set(),
      qualified: new Set(),
    }
    try {
      // Visual Studio saves C# files with a BOM, which would hide a first-line `namespace`.
      parsed = extractCs(readFileSync(full, 'utf8').replace(/^\uFEFF/, ''))
    } catch { /* unreadable -> bare record */ }
    csParsed.push({ rel, project: csProject(args.root, dirname(full)), ...parsed })
    continue
  }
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

const csDeps = resolveCs(csParsed)
const csRoutes = csControllerRoutes(csParsed)
for (const p of csParsed) {
  p.symbols = [...p.symbols, ...(csRoutes.get(p.rel) ?? []), ...p.minimalRoutes]
  const base = p.rel.split('/').pop().replace(/\.cs$/, '')
  const ns = p.namespaces[0] ?? ''
  const mod = ns ? `${ns}.${base}` : base
  // The type named after the file (`UserService.cs`, or a partial part like `UserService.Queries.cs`) is the file element.
  const primary = p.symbols.find((s) => s.kind === 'class' && s.name === base.split('.')[0])
  elements.push({
    file: p.rel,
    lang: 'cs',
    module: mod,
    title: base,
    symbol: null,
    line: 1,
    parent: null,
    rawImports: csDeps.get(p.rel) ?? [],
    rawDepCount: p.usings.length,
    rawAllImports: [],
    aliasImports: [],
    extends: primary?.extends ?? [],
  })
  const seen = new Set([base.toLowerCase()])
  const suffix = new Map()
  const keepKind = (kind) => !args.noSymbols && (!args.symbolKinds || args.symbolKinds.includes(kind))
  for (const s of p.symbols) {
    if (s === primary) continue
    let name = s.name
    if (s.minimal && seen.has(name.toLowerCase())) continue // the same pattern mapped twice (e.g. per API version)
    if (s.kind === 'route') {
      // Overloads, several templates on one action and handlers named like the file would otherwise collide.
      if (seen.has(name.toLowerCase())) name = `${s.name}_${s.verb.split(',')[0].toLowerCase()}`
      // Count on from the last suffix, so a name repeated on every controller of a huge file stays linear.
      let n = suffix.get(s.name) ?? 2
      while (seen.has(name.toLowerCase())) name = `${s.name}_${n++}`
      suffix.set(s.name, n)
    } else if (seen.has(name.toLowerCase())) {
      continue
    }
    seen.add(name.toLowerCase())
    if (!keepKind(s.kind)) continue
    elements.push({
      file: p.rel,
      lang: 'cs',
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
// C# using directives name namespaces, matched by prefix like Java packages.
const CS_LIB_SIGNALS = [
  ['Confluent.Kafka', 'container', 'Kafka Message Broker', 'Apache Kafka'],
  ['RabbitMQ.Client', 'container', 'RabbitMQ Broker', 'RabbitMQ'],
  ['Microsoft.EntityFrameworkCore', 'database', 'Relational Database', 'EF Core'],
  ['Npgsql', 'database', 'Postgres Database', 'PostgreSQL'],
  ['Microsoft.Data.SqlClient', 'database', 'Relational Database', 'SQL Server'],
  ['System.Data.SqlClient', 'database', 'Relational Database', 'SQL Server'],
  ['Dapper', 'database', 'Relational Database', 'Dapper'],
  ['StackExchange.Redis', 'database', 'Redis Cache', 'Redis'],
  ['MongoDB.Driver', 'database', 'MongoDB', 'MongoDB'],
  ['Amazon.S3', 'database', 'S3 Artifact Store', 'S3'],
]
/** Detect infrastructure containers, external actors, and client-lib proposals from repo manifests. */
function scanInfra(root, o, gitignore, allImports, routes, javaImports = [], csUsings = []) {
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
  for (const [prefix, kind, title, tech] of CS_LIB_SIGNALS) {
    if (csUsings.some((s) => s === prefix || s.startsWith(`${prefix}.`))) {
      push({
        kind,
        title,
        technology: tech,
        source: `client-lib:${prefix.replace(/\./g, '-')}`,
        reason: `code uses ${prefix}`,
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
  csParsed.flatMap((p) => p.usings.map((u) => u.name)),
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
    files.filter((f) => !f.endsWith('.java') && !f.endsWith('.cs')).length
  } ts/js files + ${javaParsed.length} java files + ${csParsed.length} c# files + ${yamlFiles} yaml -> ${args.out}; proposals: ${proposals.length}`,
)
