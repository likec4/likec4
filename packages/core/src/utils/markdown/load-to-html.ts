import type { markdownToHtml } from './to-html'

/**
 * Loads `markdownToHtml` on demand, for browsers: with the static import the highlighter of code blocks
 * is in the first load of the app.
 */
export async function loadMarkdownToHtml(): Promise<typeof markdownToHtml> {
  const module = await import('./to-html')
  return module.markdownToHtml
}
