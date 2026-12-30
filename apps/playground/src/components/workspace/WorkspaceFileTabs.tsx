import { usePlayground, usePlaygroundWorkspace } from '$hooks/usePlayground'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'

/**
 * Files of the playground, as tabs of the editor
 */
export function WorkspaceFileTabs() {
  const playground = usePlayground()
  const { filenames, activeFilename } = usePlaygroundWorkspace()

  return (
    <FileTabList role="tablist" aria-label="Files">
      {filenames.map(filename => (
        <FileTab
          key={filename}
          type="button"
          role="tab"
          aria-selected={filename === activeFilename}
          onClick={() => playground.changeActiveFile(filename)}
        >
          {filename}
        </FileTab>
      ))}
    </FileTabList>
  )
}

const FileTabList = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5',
    flex: '1',
    minWidth: '0',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': { display: 'none' },
  },
})

const FileTab = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    height: '[28px]',
    paddingInline: '2.5',
    borderRadius: 'sm',
    fontFamily: 'mono',
    fontSize: 'xs',
    color: 'text.dimmed',
    whiteSpace: 'nowrap',
    _selected: {
      color: 'text',
      backgroundColor: 'surface.hover',
    },
  }),
})
