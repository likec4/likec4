import type { KeyboardEvent } from 'react'
import { styled } from '@likec4/styles/jsx'
import { useWorkspaceSearchActions } from '../../components/workspace-search/store'

/**
 * Filters the projects as you type; Enter searches elements and views of all projects (as ⌘K)
 */
export function ProjectSearch({ query, onQueryChange, shown, total }: {
  query: string
  onQueryChange: (query: string) => void
  shown: number
  total: number
}) {
  const { open } = useWorkspaceSearchActions()
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (true) {
      case e.key === 'Enter':
        e.preventDefault()
        open({ query })
        break
      case e.key === 'Escape' && query !== '':
        e.preventDefault()
        onQueryChange('')
        break
    }
  }
  return (
    <SearchBox>
      <styled.label htmlFor="workspace-home-search" srOnly>Search projects</styled.label>
      <SearchInput
        id="workspace-home-search"
        type="search"
        value={query}
        onChange={e => onQueryChange(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        placeholder="Search projects"
        autoComplete="off"
        spellCheck={false}
      />
      <SearchHint>
        <span aria-live="polite">
          {query.trim() ? `${shown} of ${total} projects` : `${total} projects`}
        </span>
        <span>Enter searches elements and views</span>
        <styled.span flex="1" />
        <Kbd>⌘K</Kbd>
        <span>anywhere</span>
      </SearchHint>
    </SearchBox>
  )
}

const SearchBox = styled('div', {
  base: {
    layerStyle: 'surface.panel',
    borderRadius: '[16px]',
    paddingInline: '[18px]',
    paddingTop: '4',
    paddingBottom: '3',
    '&:has(input:focus-visible)': {
      outline: '[2px solid {colors.border.focus}]',
      outlineOffset: '[2px]',
    },
  },
})

const SearchInput = styled('input', {
  base: {
    width: 'full',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontFamily: 'body',
    fontSize: '[17px]',
    lineHeight: '[1.4]',
    color: 'text.heading',
    '&::-webkit-search-cancel-button': { display: 'none' },
    _placeholder: { color: 'text.dimmed' },
  },
})

const SearchHint = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '2',
    marginTop: '4',
    textStyle: 'caption',
    fontVariantNumeric: 'tabular-nums',
    // the count and the Enter hint: a dot between them
    '& > span:nth-child(2)::before': { content: '"·"', marginInlineEnd: '2' },
  },
})

const Kbd = styled('kbd', {
  base: {
    fontFamily: 'mono',
    fontSize: '[11px]',
    paddingInline: '[5px]',
    borderRadius: '[4px]',
    border: 'subtle',
    color: 'text.dimmed',
  },
})
