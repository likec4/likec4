import type { DeploymentElementModel, ElementModel, LikeC4Model, LikeC4ViewModel } from '@likec4/core/model'
import type { Fqn, MarkdownOrString } from '@likec4/core/types'
import { extractRefs } from '@likec4/core/utils'

export type ElementMentions = {
  elements: ElementModel[]
  deployments: DeploymentElementModel[]
  views: LikeC4ViewModel[]
}

type Text = MarkdownOrString | null | undefined

function linksTo(fqn: Fqn, text: Text): boolean {
  // Parsing is slow in large models, skip texts without the link
  if (!text?.md?.includes(`[[${fqn}`)) {
    return false
  }
  return extractRefs(text.md).some(ref => ref.kind === 'element' && ref.target === fqn)
}

/**
 * Finds elements, deployment nodes and views with a link to the element (`[[fqn]]`)
 * in their description or summary.
 */
export function findMentions(model: LikeC4Model, fqn: Fqn): ElementMentions {
  const isMentionedIn = (source: { description?: Text; summary?: Text }) =>
    linksTo(fqn, source.description) || linksTo(fqn, source.summary)

  return {
    elements: [...model.elements()].filter(e => e.id !== fqn && isMentionedIn(e.$element)),
    // `$node` has only own texts, instances don't repeat the mentions of their element
    deployments: [...model.deployment.elements()].filter(d => isMentionedIn(d.$node)),
    views: [...model.views()].filter(v => linksTo(fqn, v.$view.description)),
  }
}
