# Markdown dynamic views (`*.c4.md`) — experiment

Local experiment. One `*.c4.md` file defines exactly one **dynamic view**.
Prose-first: the Markdown is documentation, the diagram is derived from it.

This module (`src/markdown-views/`) must **not import `langium`** (directly or via `../ast`, `../generated`, etc.).
Allowed dependencies: `@likec4/core` (and its subpaths), `yaml`, and other modules in this folder.
The contract with the rest of the system is `./types.ts` (core types only).

## Document structure

````markdown
---
id: checkout # optional, defaults to the file name without `.c4.md`
variant: sequence # diagram | sequence
tags: [checkout, critical]
order: 3
links:
  - https://example.com/jira/PROJ-1
  - { url: https://example.com/wiki, title: Wiki }
routing: ortho # spline | ortho
---

# Checkout flow

Everything between the H1 and the first step is the view description (Markdown).

---

## [[shop.customer]] -> [[shop.web]]: Opens cart

Notes of the step: all Markdown of the section, H3+ allowed.

## [[shop.web]] -> [[shop.api]]

```yaml
title: POST /orders
technology: HTTPS
line: dashed
```
````

Notes…

---

## alt: Payment result when: Card declined

## [[shop.api]] <- [[shop.payments]]: Declined

---

## else:

## [[shop.api]] <- [[shop.payments]]: Approved

---

## end: alt

```
### View frontmatter
- Only at the very beginning of the file (line 1 is `---`).
- Keys: `id`, `variant`, `tags`, `order`, `links`, `routing`. Unknown key → error.
- View id: `id` key, otherwise file name without `.c4.md`. Must match `/^([a-zA-Z]|_+[a-zA-Z0-9])[-\w]*$/`, otherwise error.

### Title and description
- First H1 → view title (plain text; `[[refs]]` rendered as their target text).
- Markdown between the H1 (or the view frontmatter if no H1) and the first step/structural frontmatter → view `description` (`{ md }`), trimmed; empty → `null`.

### Steps
- A step is an **H2**: `## <ref> <arrow> <ref>[: title]`
  - `<ref>` is `[[full.fqn]]` (a `|label` part is ignored). Only full FQNs.
  - `<arrow>` is `->` or `<-`. `<-` is a backward step: source/target are swapped and `isBackward: true` (same as DSL).
  - Optional title after the first `:` following the target ref.
  - No chains (`a -> b -> c`), no kinds in the heading.
- Any H2 that does not match the step syntax → error (never silently treated as prose).
- H1 after the first one → warning (ignored). H3+ are prose.
- **Step properties**: if the **first block** right after the heading is a fenced code block with language `yaml`, it holds step properties:
  `title`, `technology`, `description`, `kind`, `color`, `line` (solid|dashed|dotted), `head`, `tail`
  (none|normal|onormal|dot|odot|diamond|odiamond|crow|open|vee), `navigateTo`. Unknown key → error.
  If `title` is given both in the heading and in YAML, the heading wins (no diagnostic).
  Any later `yaml` fence is ordinary notes content.
- **Notes** = Markdown of the section after the heading (and after the props fence) until the next H2 or structural frontmatter.
  A trailing bare `---` (thematic break) is trimmed. Empty → no notes. Stored as `{ md }`.

### Structural frontmatter (control flow)
- A `---` line immediately followed (no blank line) by YAML lines and a closing `---` line, anywhere after the view frontmatter.
  (CommonMark would parse it as thematic break + setext heading, so detection is line-based, before Markdown parsing.)
- It only describes control flow. Keys are processed **in written order**:
  - openers: `par`/`parallel`, `opt`, `loop`, `break`, `alt`, `try` — value = block title (may be empty/null)
  - branches: `when`/`if`, `else` (only directly inside `alt`); `catch`, `finally` (only inside `try`) — value = title
  - a new branch implicitly closes the previous branch of the same block
  - `end: alt` or `end: [par, alt]` closes blocks innermost-first; names must match the open blocks
- `end` is mandatory, also at the end of the file. Unclosed block → error.
- Errors (same as DSL validation): `par` directly inside `par`; branch outside its block; `alt` without branches;
  steps directly inside `alt` outside a branch; empty block/branch; unknown key.
- A bare `---` (followed by a blank line, or not followed by `key: value` YAML + closing `---`) is just a horizontal rule.
- Prose between a structural frontmatter and the next step heading is documentation only (ignored by the model).

### Mapping to core
- Steps → `c4.Step` (`source`, `target`, `title`, `kind`, `description`, `technology`, `notes`, `color`, `line`, `head`, `tail`, `isBackward`, `navigateTo`, `astPath`).
- Blocks → `c4.Step.Parallel` / `Opt` / `Loop` / `Break` / `Alt` (`when`/`else` branches) / `Try`.
- `astPath`: stable unique string per step, DSL-like: `/steps@0`, `/steps@3/steps@1`, `/steps@4/branches@1/steps@0`, `/steps@5/catch/steps@0`.
- No `rules` (include/style/autoLayout are out of scope for the experiment).

## Semantic validation (needs the model, via `MarkdownViewResolver`)
- Step endpoints: unknown FQN → error; step between parent and child → error ("Invalid parent-child relationship"). Self-steps allowed.
- `[[fqn]]` / `[[view:id]]` refs anywhere in prose → warning if unresolved.
- `kind` → must be a known relationship kind. `color` → theme or custom color. `navigateTo` → must be an existing **dynamic** view.
- View id conflict with another view → error at the id (frontmatter `id` or H1/line 1 when from file name).

## Out of scope (experiment)
include/style/autoLayout, DSL `navigateTo` → md view, relative images in notes, writeback, compare views/diffs,
find-references/rename, formatter, TextMate grammar.
```
