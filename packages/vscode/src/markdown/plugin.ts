import type { DocumentModels, MarkdownRpc, Snapshot } from './models.ts'
import { equalsSet } from '@likec4/core/utils'
import { isLikeC4Fence, parseFenceOptions, parseViewId } from './fence.ts'
import { escapeHtml } from './html.ts'
import { loadDocument, pickSnapshots } from './models.ts'
import { documentUriOf } from './resolveProject.ts'

// The classic preview supplies its own Markdown-it instance.
type Token = { type: string; info: string; markup: string; content: string }
type Env = { currentDocument?: unknown }
export interface Renderer {
  render(tokens: Token[], options: unknown, env: Env): string
  renderToken(tokens: Token[], idx: number, options: unknown): string
  rules: {
    fence?: (tokens: Token[], idx: number, options: unknown, env: Env, self: Renderer) => string
  }
}

const REFRESH_RETRY_MS = 1_000

type Preview = {
  names: ReadonlySet<string>
  models?: DocumentModels
  retryTimer?: ReturnType<typeof setTimeout> | undefined
}

function clearRetry(entry: Preview | undefined) {
  if (entry?.retryTimer !== undefined) {
    clearTimeout(entry.retryTimer)
    entry.retryTimer = undefined
  }
}

interface Host {
  enabled(): boolean
  document(uri: string): object | undefined
  refresh(reason?: 'retry'): void
}

function notice(message: string) {
  return `<blockquote class="likec4-notice">${escapeHtml(message)}</blockquote>\n`
}

function loadingNotice() {
  return '<blockquote class="likec4-notice" data-likec4-loading>Loading LikeC4 diagram…<div class="likec4-loading-hint">If the diagram does not appear, run "Markdown: Refresh Preview".</div></blockquote>\n'
}

/** Markdown-it renders synchronously. Publish one completed snapshot on the next render. */
export function createPlugin(rpc: MarkdownRpc, host: Host) {
  const previews = new WeakMap<object, Preview>()

  async function load(
    doc: object,
    uri: string,
    names: Set<string>,
    entry: Preview,
    reused: DocumentModels,
  ) {
    try {
      entry.models = await loadDocument(rpc, uri, names, reused)
    } catch (error) {
      const merged = new Map<string, Snapshot>(reused)
      for (const name of names) {
        if (!merged.has(name)) {
          merged.set(name, { error: String(error) })
        }
      }
      entry.models = merged
    }
    const isCurrent = () => previews.get(doc) === entry && host.enabled() && host.document(uri) === doc
    if (!isCurrent()) {
      return
    }
    entry.retryTimer = setTimeout(() => {
      entry.retryTimer = undefined
      if (isCurrent()) {
        host.refresh('retry')
      }
    }, REFRESH_RETRY_MS)
    host.refresh()
  }

  return (md: { renderer: Renderer }) => {
    const render = md.renderer.render.bind(md.renderer)
    const fence = md.renderer.rules.fence
    let current: { preview: Preview | undefined; names: Set<string>; emitted: Set<string> } | undefined

    md.renderer.render = (tokens, options, env) => {
      const uri = documentUriOf(env?.currentDocument)
      const doc = uri ? host.document(uri) : undefined
      if (!uri || !doc) {
        return render(tokens, options, env)
      }

      if (!host.enabled() || !tokens.some(t => t.type === 'fence' && isLikeC4Fence(t.info, t.markup))) {
        clearRetry(previews.get(doc))
        previews.delete(doc)
        return render(tokens, options, env)
      }
      const names = new Set<string>()
      const preview = previews.get(doc)
      const previous = current
      current = { preview, names, emitted: new Set() }
      let html: string
      try {
        html = render(tokens, options, env)
      } finally {
        current = previous
      }

      if (!names.size) {
        clearRetry(preview)
        previews.delete(doc)
      } else if (!preview || !equalsSet(preview.names, names)) {
        clearRetry(preview)
        const reused = pickSnapshots(preview?.models, names)
        if (reused.size === names.size) {
          previews.set(doc, { names, models: reused })
        } else {
          const entry: Preview = { names, ...(reused.size > 0 ? { models: reused } : {}) }
          previews.set(doc, entry)
          void load(doc, uri, names, entry, reused)
        }
      } else if (preview.models !== undefined) {
        clearRetry(preview)
      }
      return html
    }

    md.renderer.rules.fence = (tokens, idx, options, env, self) => {
      const token = tokens[idx]!
      if (!current || !isLikeC4Fence(token.info, token.markup)) {
        return fence ? fence(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options)
      }
      const parsed = parseViewId(token.content)
      if (!parsed.ok) return notice(parsed.message)
      const { viewId } = parsed
      const { project, browser, variant, scheme } = parseFenceOptions(token.info)

      const { preview, emitted, names } = current
      names.add(project ?? '')
      const model = preview?.models?.get(project ?? '')
      if (!model) return loadingNotice()
      if ('error' in model) return notice(model.error)
      if (!model.views.has(viewId)) return notice(`View "${viewId}" not found in "${model.id}".`)

      const id = escapeHtml(`likec4-model-${model.id}`)
      let html = ''
      if (!emitted.has(model.id)) {
        emitted.add(model.id)
        html = `<div hidden id="${id}"><script type="application/json">${model.json}</script></div>\n`
      }
      const variantAttr = variant ? ` data-variant="${variant}"` : ''
      return html +
        `<div class="likec4-view" data-model="${id}" data-view="${
          escapeHtml(viewId)
        }" data-browser="${browser}"${variantAttr} data-scheme="${scheme}"></div>\n`
    }
    return md
  }
}
