import { usePlayground, usePlaygroundContext, usePlaygroundWorkspace } from '$hooks/usePlayground'
import { styled, VStack } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { HoverCard, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'

/**
 * Files of the playground, as tabs of the editor; a warning when the model has errors
 */
export function WorkspaceFileTabs() {
  const playground = usePlayground()
  const { filenames, activeFilename } = usePlaygroundWorkspace()

  const diagnosticErrors = usePlaygroundContext(s => s.diagnosticErrors)

  return (
    <>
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
      {diagnosticErrors.length > 0 && (
        <HoverCard position="bottom-start">
          <HoverCard.Target>
            <ErrorsBadge role="status">
              <IconAlertTriangle size={14} stroke={1.75} />
              <span>{diagnosticErrors.length}</span>
            </ErrorsBadge>
          </HoverCard.Target>
          <HoverCard.Dropdown p="xs" maw={480}>
            <VStack alignItems="flex-start" gap="1">
              {diagnosticErrors.map((error, i) => <Text component="div" c="red.7" key={i} fz="sm">{error}</Text>)}
            </VStack>
          </HoverCard.Dropdown>
        </HoverCard>
      )}
    </>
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

const ErrorsBadge = styled('span', {
  base: {
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    height: '[22px]',
    paddingInline: '1.5',
    borderRadius: 'sm',
    fontSize: 'xs',
    fontWeight: 'medium',
    color: 'status.danger.light.text',
    backgroundColor: 'status.danger.light',
    cursor: 'default',
  },
})
