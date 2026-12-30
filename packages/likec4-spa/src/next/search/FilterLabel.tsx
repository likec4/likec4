import type { SearchFilter } from './model-search'
import { styled } from '@likec4/styles/jsx'

/** A filter as the field shows it: its prefix dimmed, `kind:` app, `owner:` checkout */
export function FilterLabel({ filter }: { filter: SearchFilter }) {
  const [prefix, name] = (() => {
    switch (filter.type) {
      case 'tag':
        return ['#', filter.tag]
      case 'kind':
        return ['kind: ', filter.kind]
      case 'metadata':
        return [`${filter.key}: `, filter.value]
    }
  })()
  return (
    <>
      <styled.span color="text.dimmed">{prefix}</styled.span>
      {name}
    </>
  )
}
