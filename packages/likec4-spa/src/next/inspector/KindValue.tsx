import { filterToken } from '../search/model-search'
import { useShellActions } from '../state/useShellActions'
import { InlineButton } from '../ui/buttons'
import { FactText } from '../ui/sections'

/**
 * A kind, as the value of a fact: it opens the search, filtered by it (as a value of the metadata does).
 * The search finds what is of this kind in both models: elements, relationships, deployment nodes and instances
 */
export function KindValue({ kind }: { kind: string }) {
  const { openSearch } = useShellActions()
  return (
    <FactText>
      <InlineButton
        type="button"
        display="inline"
        textAlign="left"
        title={`Find everything of kind ${kind}`}
        onClick={() => openSearch({ request: filterToken({ type: 'kind', kind }) })}
      >
        {kind}
      </InlineButton>
    </FactText>
  )
}
