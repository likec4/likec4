---
name: code-to-likec4
description: Scan an existing TypeScript/JavaScript, Python, Java or C# codebase and generate a validated LikeC4 architecture model (specification + model + views). Use when asked for an architecture diagram, C4 model, likec4, code-to-diagram, or codebase overview.
license: MIT
compatibility: Requires node >=20 (TypeScript/JavaScript, Java and C# repos) and/or python3 (Python repos)
metadata:
  version: '0.1.0'
---

# code-to-likec4

Generate a LikeC4 architecture model from an existing codebase. The scripts do the deterministic work; you only assign names, grouping, and titles. Never hand-write `.c4` syntax.

For DSL rules, load the `likec4-dsl` skill: `references/specification.md`, `model.md`, `views.md`, `identifier-validity.md`, and `cli.md`. This skill does not duplicate those rules.

Quick one-liner (best-effort: raw titles, all proposals promoted, nothing pruned):

```bash
<skill>/scripts/discover.sh quick --root <repo> --out ./generated --system <name>
# flooded diagram (too many elements)? use file-level + routes instead:
<skill>/scripts/discover.sh quick --root <repo> --out ./generated --system <name> --granularity file
```

Defaults when the user gives no args: `--root .`, `--out ./generated`, `--system <basename-of-root-sanitized>` (fallback `cloud`). Run quick immediately without asking; only ask when overwriting an existing `--out` dir or exceeding budgets.

For curated output, run the steps below with manual labeling in between.

This skill is write-path only (`scan -> IR -> .c4`); use `@likec4/mcp` for read-path queries.

## Workflow

### 1. Scan (deterministic, no LLM judgment)

Run from the repo root:

```bash
<skill>/scripts/discover.sh scan --root ./src --out /tmp/ir.json
# flags: --root <dir> (default .), --out <file|-> (default stdout),
#   --max-files 2000, --include-tests (default false),
#   --include "<glob>" (repeatable, replaces defaults),
#   --exclude "<glob>" (repeatable, merges with defaults),
#   --no-symbols | --symbol-kinds <csv> (file-level granularity, see below)
# (calls scripts/scan.mjs; same flags)
```

- `scan.mjs` walks TS/JS with node stdlib (import regex + exported class/function names for titles) and spawns `scan.py --root <dir>` once for Python (`ast` stdlib only; skipped automatically when the repo has no `.py` files). Granularity flags (`--no-symbols`, `--symbol-kinds`) are forwarded to `scan.py`.
- Java (`.java`) is scanned by `scan.mjs` too (node stdlib, comment- and string-aware regex). Imports, wildcard imports and same-package type references resolve to the scanned files that declare those types (JDK and library types are skipped). The type named after its file is the file element (its `extends`/`implements` land on it); other top-level types become `class` symbols. Spring MVC handlers (`@GetMapping`/`@PostMapping`/.../`@RequestMapping`, with the class-level `@RequestMapping` prefix) become `route` symbols; `@FeignClient` interfaces are outbound clients and are skipped, and a path held in a constant shows as `<Paths.ITEM>`. Test sources (any `test/` or `tests/` folder, `src/<name>Test<name>/` such as `src/integrationTest/`, `*Test.java`, `*Tests.java`, `*IT.java`) are skipped unless `--include-tests`. Maven's `target/` is skipped only through `.gitignore` or `--exclude`. Java files count toward `--max-files`; in a mixed repo, pass `--exclude '**/*.java'` to scan without them.
- C# (`.cs`) is scanned by `scan.mjs` too (node stdlib, comment- and string-aware regex, including verbatim and raw strings). `using` directives (plain, `static`, aliases, and `global using` within the same `.csproj` project), the enclosing namespaces and qualified names resolve to the scanned files that declare the referenced types (framework and NuGet types are skipped). The type named after its file (`UserService.cs`, or a partial part such as `UserService.Queries.cs`) is the file element and carries its base types; other top-level types become `class` symbols. ASP.NET Core routes become `route` symbols: attribute-routed controller actions (`[HttpGet]`/`[HttpPost]`/.../`[Route]`/`[AcceptVerbs]`, with the class-level `[Route]`, also inherited from a base controller, `[controller]`/`[action]`/`[area]` tokens and `/`-absolute templates; a constant shows as `<Routes.Item>`), `{controller}/{action}` for every public action of a conventionally routed controller (an `Async` suffix is dropped from action names; overrides, `[ActionName]` and `[NonAction]` count as in ASP.NET Core), and minimal APIs (`MapGet`/`MapPost`/.../`MapMethods` with a literal pattern, under `MapGroup` prefixes held in variables or chained). Test projects (`*.Tests/`, `*.UnitTests/`, `Tests/`, `*Test.cs`, `*Tests.cs`), `bin/`, `obj/`, `*.g.cs`, `*.Designer.cs` and EF Core migrations with their default file names (`20240101120000_Init.cs`, `*ModelSnapshot.cs`) are skipped (tests unless `--include-tests`). Of each `#if`/`#elif`/`#else`, only the first branch that is not `false` is read, whatever the build defines: check the others by hand. C# files count toward `--max-files`; in a mixed repo, pass `--exclude '**/*.cs'` to scan without them.
- Granularity (default): file = parent element; module classes, top-level functions, and route handlers (FastAPI decorators / Express-style registrations / Spring MVC mappings / ASP.NET Core routes) = nested components with `parent` + `line` evidence. Symbol-free files fall back to file = component.
- Too many elements? When a scan yields dozens of files, per-function symbols flood the diagram with helpers (`pad2`, `sleep`, `esc`, ...). Prefer file-level + routes: `quick --granularity file`, or step by step: `scan --symbol-kinds route` -> `auto-label --keep-symbols route` -> `emit --drop-symbols`. Routes always survive pruning (they carry the HTTP surface); plain functions/variables/classes are dropped. Rule of thumb: switch to `file` granularity when any single file contributes >5 symbols or the labeled IR exceeds ~40 elements.
- Infra/actor candidates arrive as `proposals[]` (with `source` evidence) — promote or drop each, never auto-add.
- Default ignores: `node_modules, dist, build, .venv, __pycache__, .git` + symlinks + `.gitignore` rules. `--include` replaces default extensions; `--exclude` merges.
- Output envelope: `{ "elements": [...] }` per `references/ir-schema.md`. `scan.mjs` enforces `--max-files` (default 2000) and exits non-zero when exceeded; `auto-label.mjs` and `emit.mjs` only warn when the element count exceeds 200, so confirm the over-budget output with the user.

### 2. Group and label (only LLM step)

1. Default hierarchy = directory tree + fan-in/fan-out from IR `imports`/`calls`. Keep it unless clearly wrong.
2. Assign each element `fqn` as `<system>.<area>.<Name>` and a human `title`. Preserve `file`, `lang`, `imports`, `calls`, `extends`, `technology`.
3. Guardrails:
   - Identifier, FQN, and nesting rules come from the `likec4-dsl` skill (`references/identifier-validity.md`, `references/model.md`). Do not restate or invent them.
   - The emitter's contract is fixed: kinds `person, system, container, component, database`; relationship kinds `http, kafka, s3, promql, inproc` (+ `calls, imports, inherits` aliases). Never invent kinds.
   - Use titles for display names; the emitter sanitizes identifiers, dedupes generated FQNs, and fails on duplicate explicit FQNs.
   - Every element keeps `tags: ["autogenerated"]` in IR (metadata only, not rendered). Provenance in output is a file header comment (`// Generated by code-to-likec4 ...`), never per-element tags.
4. Write the labeled IR to `/tmp/ir.labeled.json`. Ask before exceeding element/file budgets.

### 3. Emit (deterministic, string template by default)

```bash
<skill>/scripts/discover.sh emit --in /tmp/ir.labeled.json --out ./generated --system <name>
# file-level + routes safety net (drops helper symbols even if the labeled IR
# still contains them):
# <skill>/scripts/discover.sh emit --in /tmp/ir.labeled.json --out ./generated --system <name> --drop-symbols
# emits spec.c4/model.c4/views.c4, runs --check when likec4 is installed,
# then validates with the likec4 CLI when available
```

- `emit.mjs` has zero dependencies. It sanitizes identifiers, dedupes FQNs, and fails closed on duplicates or bad identifiers. `--check` additionally runs `LikeC4.fromSource().getErrors()` when the `likec4` package is installed (skipped with a note otherwise); template output stays canonical.
- Editing replaces, never merges. Confirm before overwriting an existing `./generated`.

### 4. Validate

```bash
npx -y likec4@1 validate --no-layout --json ./generated
# gate: .valid == true, .stats.filteredErrors == 0
```

- See `references/validation.md` for the `computedModel().elementsWhere()` vitest recipe.
- If `likec4` is absent locally, `emit.mjs` self-check (dup FQN / bad identifier) is the minimum gate.
- CLI flags and output fields are documented in the `likec4-dsl` skill (`references/cli.md`). This skill does not duplicate them.
- Lossy round-trip (`toDSL`/`writeDSL`) is one-way generation, never a formatter.

### 5. Preview / serve

```bash
npx -y likec4@1 start ./generated
# or: likec4 preview-view via MCP for file-less iteration
```

## Constraints

- Never hand-write `.c4` syntax; always go through `emit.mjs`.
- Never invent element/relationship kinds or tags beyond the emitted contract without declaring them in `spec.c4`.
- Never exceed file/element budgets silently — ask first.
- `deployment {}` and dynamic views are out of scope for v1.

## File map

- `scripts/scan.mjs`, `scripts/scan.py` — deterministic scanners.
- `scripts/discover.sh` — one entry point: `scan` (-> `scan.mjs`), `emit` (-> `emit.mjs --check` + CLI validate when available), and `quick` (scan -> `auto-label.mjs` -> emit -> validate in one go).
- `scripts/auto-label.mjs` — best-effort labeling for `quick` (prettified titles, import wiring incl. barrels/aliases, all proposals promoted). Reuses `sanitize` from `emit.mjs`; mirrors its default FQN assignment.
- `scripts/emit.mjs` — deterministic emitter (template canonical + optional `--check`). Importable (`sanitize`, `emitModel`, `checkModel`).
- `references/ir-schema.md` — IR field table + examples.
- `references/validation.md` — validation command + vitest recipe.
- `references/troubleshooting.md` — scanner/emitter failure modes; DSL errors point to `likec4-dsl`.
- `assets/templates/` — starting `spec.c4`, `model.c4`, `views.c4`.
