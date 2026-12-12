import { styled } from '@likec4/styles/jsx'
import { IconFilter } from '@tabler/icons-react'
import { useWorkspaceSearchActions } from '../workspace-search/store'

/**
 * Field that narrows the project cards and table as you type, focused when the page opens
 */
export function ProjectsFilter({ value, onChange, total }: {
  value: string
  onChange: (value: string) => void
  total: number
}) {
  const { open } = useWorkspaceSearchActions()
  return (
    <Field>
      <IconFilter size={16} aria-hidden />
      <input
        type="search"
        aria-label="Search projects"
        placeholder={`Search ${total} projects (* wildcard)`}
        autoComplete="off"
        spellCheck={false}
        // a visitor lands here to find their project
        autoFocus
        value={value}
        onChange={e => onChange(e.currentTarget.value)}
        onKeyDown={e => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            onChange('')
          }
          // the workspace search hotkeys ignore inputs
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault()
            open({})
          }
        }}
      />
    </Field>
  )
}

const Field = styled('label', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    flex: '[1 1 240px]',
    maxWidth: '[320px]',
    height: '[32px]',
    paddingLeft: '[10px]',
    paddingRight: '2',
    borderRadius: 'sm',
    borderWidth: '1',
    borderStyle: 'solid',
    borderColor: 'border.subtle',
    backgroundColor: 'surface.field',
    color: 'text.dimmed',
    cursor: '[text]',
    _hover: {
      borderColor: 'border.default',
    },
    _focusWithin: {
      borderColor: 'border.default',
    },
    '& > svg': {
      flexShrink: '0',
    },
    '& > input': {
      flex: '1',
      minWidth: '0',
      height: '[100%]',
      border: 'none',
      outline: 'none',
      backgroundColor: '[transparent]',
      color: 'text',
      fontFamily: 'body',
      fontSize: 'sm',
    },
    '& > input::placeholder': {
      color: 'text.dimmed',
    },
  },
})
