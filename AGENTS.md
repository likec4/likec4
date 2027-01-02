# Repository Guidelines

AGENTS.md is the canonical shared repository instruction file. Tool-specific files must import, point to, or defer to this file instead of duplicating repository guidance.

LikeC4 is an architecture-as-code tool for visualizing software architecture. It provides a DSL for describing architecture, a language server, CLI, VSCode extension, and web-based diagram visualization.

## Read task guidance before work

AGENTS.md is the entry point and canonical shared policy. The linked references own the detailed rules;
do not copy them into tool adapters. Paths below are relative to the repository root.
Use the terms of the [glossary](GLOSSARY.md) in code, docs, UI texts and commits, and do not use the words it says to avoid.
Existing names in the code and the public API may differ; do not rename them for this reason alone.
Before planning, editing, or reviewing, read each reference that matches the task, including cross-package work.
Read these files explicitly; do not depend on automatic nested instruction or skill discovery.

- To locate packages, apps, exports, examples, or bridge documentation: [project map](.agents/instructions/project-map.md).
- For model stages, Builder types, SDK APIs, DSL generation/writeback, core declarations, view drift,
  grammar, or language services: [model and API rules](.agents/instructions/model-api.md). Read for changes in
  `packages/core`, `packages/language-server`, `packages/language-services`, `packages/generators`, or `packages/likec4`.
- For data flow between the app and the language server, or to find which of `packages/diagram`,
  `packages/likec4-spa` and `packages/vite-plugin` to change: [webapp overview](.agents/instructions/webapp.md).
- For diagram UI and state, changes in `packages/diagram`: [diagram rules](.agents/instructions/diagram.md).
- For pages, routes, app state and the docking shell, changes in `packages/likec4-spa`:
  [SPA rules](.agents/instructions/spa.md).
- For virtual modules, RPC and `./internal` consumers, changes in `packages/vite-plugin`:
  [vite-plugin rules](.agents/instructions/vite-plugin.md).
- For builds, dependencies and exports of the app, `packages/react` and `packages/likec4`, including static-site builds
  and the bundled core and styles: [packaging rules](.agents/instructions/packaging.md).
- For sequence layout in either `packages/diagram/src/likec4diagram/xyflow-sequence/` or
  `packages/layouts/src/sequence/`, including calls from `packages/layouts/src/graphviz/GraphvizLayoter.ts`:
  [sequence rules](.agents/instructions/sequence.md). Also read diagram rules when
  working in the diagram.
- For UI styling — colors, typography, surfaces, buttons and list rows in `packages/diagram`,
  `packages/likec4-spa`, `packages/vscode-preview`, or changes in `styled-system/preset`:
  [design rules](DESIGN.md).
- For the documentation site in `apps/docs` (pages, translations, sidebar, redirects) or the public
  `skills/likec4-dsl` skill: [docs rules](.agents/instructions/docs.md).

Decisions and their reasons are in `docs/adrs/`, requirements of features in `docs/requirements/`. Look through the titles
before you change the architecture, a build or the conventions of a package. If your change goes against an accepted decision,
tell the user before you make it. Propose a new record only for a decision that is hard to reverse, surprising without
its context and made between real alternatives. Take the reasons from the history or from the user, do not guess them.

Keep `DESIGN.md` in sync with the Panda preset: any change in `styled-system/preset` that adds, renames,
removes or changes the meaning of a token, text style, layer style, recipe or condition must update `DESIGN.md`
in the same change.

Critical boundaries: DSL writeback loses comments, source positions, and formatting; it is generation, not formatting.
Keep data access out of `packages/diagram`; wire it through SPA and vite-plugin. RPC is dev-only;
production diagrams are read-only. Do not import `@likec4/language-server` into SPA or
`@likec4/layouts` into diagram, except `@likec4/layouts/sequence`. For core view changes, update drift detection and auto-applying logic;
ask if drift behavior is unclear. Read model and API rules before downstream typechecks after core exports change.

## Keep the guidance true

The guidance is this file, its linked references, nested `CLAUDE.md` files, `GLOSSARY.md`, `DESIGN.md` and the skills
in `.agents/skills/` and `skills/` that are tracked by git (the others come from npm packages).
Agents act on it without checking, so a wrong statement is worse than a missing one.

- When your change makes a statement in the guidance false, correct it in the same change. Before you finish,
  search the guidance for the files, packages, commands and names that you moved, renamed, removed or gave another meaning.
- When you find a statement that does not match the code and it is not part of your task, tell the user.
  Do not change the code to match it, and do not just work around it.
- Add a rule when a mistake is likely to repeat and the code does not show the reason. Put it in the one reference it belongs to.
- Do not write down what is easy to see in the code, such as lists of files or counts. It is the first to become outdated.

`pnpm check:agent-instructions` finds missing paths and broken links. It does not find a statement that is no longer true.

## Build, Test, and Development Commands

- `pnpm generate` pre-generates sources; always run after checkout, big merges, refactors, and when generated files are missing.
- `pnpm build` builds packages except docs and playground.
- `pnpm typecheck` validates TypeScript; run it after `pnpm generate`.
- `pnpm test` runs Vitest suites. Use `pnpm test --no-typecheck` when only runtime tests are needed.
- `pnpm test:e2e` runs Playwright tests from the isolated `e2e` workspace and takes longer than unit tests.
- `pnpm check:agent-instructions` validates that this file remains canonical, that instruction and skill adapters do not drift, and that paths and links in the guidance exist.
- `pnpm check:react-bundle-deps` validates that `@likec4/spa`, `@likec4/react` and `likec4` declare the same runtime dependencies; see the packaging rules.

While you work, check only the package you change, and run the full suite once before you finish.
`<name>` is the package name, such as `@likec4/core` or `@likec4/spa`; `<path>` in the first line is relative to the package.

- `pnpm --filter <name> exec vitest run --no-typecheck <path>` runs the tests of a package, a folder or a file.
- `pnpm --filter <name> typecheck` checks a package together with the packages it references. Do not run `tsc -p tsconfig.json`
  instead: in `packages/likec4-spa` that config only lists references, so the command checks nothing and always passes.
- `pnpm exec oxlint --quiet <path>` and `pnpm exec dprint check <path>` check files, from the repository root.
  CI runs `pnpm ci:lint` and fails on lint errors; warnings do not fail it.

## Generated Files

Several packages have auto-generated files that must be generated before build or typecheck:

- `packages/language-server/src/generated/*` is the Langium parser generated from grammar, and the registry of bundled icons.
- `packages/vscode/src/meta.ts` is VSCode extension metadata.
- `**/routeTree.gen.ts` files are TanStack Router routes.
- `styled-system/preset/src/generated.ts` is the Panda CSS preset.
- `styled-system/styles/dist/` is generated Panda CSS styles.
- `packages/config/schema.json` is generated from `packages/config/src/schema.ts` and copied into
  `packages/likec4/config/schema.json` during the LikeC4 package build.

Do not edit git-ignored generated files; those changes will be overwritten.

Always run `pnpm generate` after checkout, when generated files are missing, after changing style presets in `styled-system/preset`, and after changing language grammar in `packages/language-server/src/like-c4.langium`.

## Coding Style & Naming Conventions

- TypeScript-first repository; use explicit types.
- Avoid `any` and avoid casts with `as` unless there is no safer alternative.
- Use oxlint for linting; keep imports sorted and type-only imports grouped first.
- The linter reports an import that crosses a layer (`no-restricted-imports`). Move the code or pass it from above;
  do not disable the rule. When a boundary itself changes, change the `oxlint.config.ts` of the package and its reference together.
  It does not see dynamic `import()`, follow the rules there yourself.
- Use JSDoc to document public classes and methods.
- Favor `switch (true)` over if-else chains.
- Use Context7 MCP tools when looking up external library or framework documentation.

## Testing Guidelines

- Take `expect` from the context of the test, `it('…', async ({ expect }) => {…})`, do not import it from `vitest`.
  It is bound to its test, so snapshots and `expect.assertions` also work in concurrent tests. Helpers get it as a parameter.
  Existing tests may import it, do not rewrite them for this reason alone.
- Snapshots are stored in `__snapshots__` folders and should be updated deliberately.
- Always run relevant tests before committing.

## Commit, Pull Request, and Changeset Guidelines

- Follow Conventional Commit-style prefixes when possible, such as `feat:`, `fix:`, `docs:`, `chore:`, `test:`, and `refactor:`.
- Keep commits focused and scoped to one change.
- PRs should include a clear description and linked issues when relevant.
- Project release changes use `.changeset/` files.
- Create changesets for user-facing package changes.
- Skip changesets when changes are only tests, generated files, internal refactors, docs-only repository instructions, or private packages that are never published such as `@likec4/tsconfig`.
- `packages/icons` is script-generated and should not be hand-edited unless explicitly requested; if it changes, verify whether the public `@likec4/icons` package needs a changeset.
- Always use `patch` changesets; versioning is handled manually by maintainers.
- Write changeset summaries from the user's perspective and focus on public impact.
- Do not mention test changes, internal refactors, config changes, cleanup, or dependency bumps in changeset summaries.

## Tooling and Adapter Policy

- AGENTS.md is the canonical shared repository instruction file.
- The root `CLAUDE.md` file is the Claude Code adapter and must contain exactly `@AGENTS.md`.
- Nested `CLAUDE.md` files may import the relevant task references directly. Keep them scoped to their subtree and do not copy rules. Currently `packages/diagram/src/likec4diagram/xyflow-sequence/CLAUDE.md` imports sequence and diagram rules.
- Tools with native `AGENTS.md` support should read `AGENTS.md` directly.
- Tool-specific files with import support should import `AGENTS.md`.
- Tools without import support may use generated plain-text adapters derived from `AGENTS.md`, but those adapters must be generated and checked for drift.
- Do not use symlink adapters for shared repository instructions; this repository has Windows CI and Windows contributors.
- Do not duplicate repository instructions into a second long-lived source of truth.
- Do not create `AGENT.md`.
- `.github/agents/*.agent.md` files may remain only as task-specific wrappers. Shared repository policy must live here in `AGENTS.md`; task details belong in its linked references.
- VS Code and GitHub Copilot coding-agent/code-review surfaces can consume `AGENTS.md`. Do not add `.github/copilot-instructions.md`; any future adapter must be generated from `AGENTS.md` and added together with drift validation.
- The `.cursor/` directory is gitignored. Contributors may add local `.cursor/rules/` files for personal use, but do not commit them.
- Repo-local developer workflow skills live in `.agents/skills/`.
- The public LikeC4 skills live in `skills/`: `likec4-dsl` for DSL syntax and `code-to-likec4` for generating a model from code.
- Claude Code discovers project skills from `.claude/skills/`; keep each tracked `.claude/skills/*` entry as a per-skill symlink to one canonical skill directory.
- Do not duplicate skill bodies into `.claude/skills/`; add or update the symlink adapter and `devops/check-agent-skills.mjs` together.
- Use `.tool-versions` for expected Node and pnpm versions.
