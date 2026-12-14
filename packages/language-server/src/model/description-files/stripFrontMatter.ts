/**
 * Removes the YAML front matter from the start of a markdown file:
 * a `---` line on the very first line (after an optional BOM), closed by a `---` or `...` line.
 * Anything else is returned as it is: a `---` further down is a horizontal rule,
 * and a front matter that is not closed is not one.
 */
export function stripFrontMatter(md: string): string {
  const match = /^\uFEFF?---[ \t]*\r?\n(?:[\s\S]*?\r?\n)?(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(md)
  return match ? md.slice(match[0].length) : md
}
