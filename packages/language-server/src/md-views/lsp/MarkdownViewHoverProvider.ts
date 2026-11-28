import type { CancellationToken, HoverParams } from 'vscode-languageserver-protocol'
import type { Hover } from 'vscode-languageserver-types'
import type { LikeC4Services } from '../../module'
import { _type } from '@likec4/core/types'
import { findRefAt, getMarkdownViewDocument, toRange } from './document'

/**
 * Longest description shown in the hover
 */
const MAX_DESCRIPTION = 400

function truncate(text: string): string {
  const trimmed = text.trim()
  return trimmed.length > MAX_DESCRIPTION ? trimmed.slice(0, MAX_DESCRIPTION).trimEnd() + '…' : trimmed
}

function viewTypeLabel(type: string): string {
  switch (type) {
    case 'dynamic':
      return 'dynamic view'
    case 'deployment':
      return 'deployment view'
    default:
      return 'element view'
  }
}

/**
 * Hover in Markdown views (`*.c4.md`, experiment):
 * `[[fqn]]` → element title, kind, FQN, technology and summary;
 * `[[view:id]]` and `navigateTo: id` → view title and type.
 */
export class MarkdownViewHoverProvider {
  constructor(protected services: LikeC4Services) {}

  async getHover(params: HoverParams, cancelToken?: CancellationToken): Promise<Hover | null> {
    const doc = getMarkdownViewDocument(this.services, params.textDocument.uri)
    if (!doc) {
      return null
    }
    const ref = findRefAt(doc.parsed, doc.textDocument.offsetAt(params.position))
    if (!ref) {
      return null
    }
    const model = await this.services.likec4.ModelBuilder.parseModel(doc.projectId, cancelToken)
    const lines = [] as string[]
    if (ref.kind === 'element') {
      const element = model?.findElement(ref.target)
      if (!element) {
        return null
      }
      lines.push(
        `<sup>\`${element.id}\`</sup>  `,
        `### ${element.title}  `,
        [`element kind \`${element.kind}\``, element.technology && `technology: ${element.technology}`]
          .filter(Boolean)
          .join(' · '),
      )
      const summary = element.summary
      if (summary.nonEmpty) {
        lines.push('', truncate(summary.md))
      }
    } else {
      const views = model?.$data.views ?? {}
      const view = Object.hasOwn(views, ref.target) ? views[ref.target] : undefined
      if (!view) {
        return null
      }
      lines.push(
        `<sup>\`${view.id}\`</sup>  `,
        `### ${view.title ?? view.id}  `,
        viewTypeLabel(view[_type]),
      )
    }
    return {
      contents: { kind: 'markdown', value: lines.join('\n') },
      range: toRange(doc.textDocument, ref.fullRange),
    }
  }
}
