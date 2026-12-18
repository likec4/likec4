import { MonacoEditor } from '$/monaco'
import { useEditorDock } from '$components/appshell/editorDock'
import { PlaygroundLayout } from '$components/appshell/PlaygroundLayout'
import {
  type LayoutedModelApi,
  DrawioContextMenuProvider,
  useDrawioContextMenu,
} from '$components/drawio/DrawioContextMenuProvider'
import { WorkspaceFileTabs } from '$components/workspace/WorkspaceFileTabs'
import { PlaygroundActorContextProvider } from '$state/context'
import { WorkspacePersistence, WorkspaceSessionPersistence } from '$state/persistence'
import { Box } from '@mantine/core'
import { createFileRoute, Outlet } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/w/$workspaceId')({
  component: WorkspaceContextPage,
  loader: async ({ params }): Promise<{
    workspaceId: string
    activeFilename: string
    title: string
    files: Record<string, string>
  }> => {
    const { Examples } = await import('$/examples')
    const id = params.workspaceId as keyof typeof Examples
    const example = Examples[id]
    if (example) {
      return WorkspaceSessionPersistence.read(id) ?? {
        workspaceId: id,
        activeFilename: example.currentFilename,
        title: example.title,
        files: {
          ...example.files,
        },
      }
    }
    return WorkspacePersistence.read(id) ?? {
      workspaceId: id,
      activeFilename: Examples.blank.currentFilename,
      ...Examples.blank,
    }
  },
})

function WorkspaceContextPage() {
  const workspace = Route.useLoaderData()
  const editor = useEditorDock()
  const [layoutedModelApi, setLayoutedModelApi] = useState<LayoutedModelApi | null>(null)

  return (
    <PlaygroundActorContextProvider workspace={workspace}>
      <DrawioContextMenuProvider layoutedModelApi={layoutedModelApi}>
        <PlaygroundLayout
          editor={editor}
          files={<WorkspaceFileTabs />}
          editorBody={<EditorPanelWithDrawioMenu setLayoutedModelApi={setLayoutedModelApi} />}
          diagram={<Outlet />}
        />
      </DrawioContextMenuProvider>
    </PlaygroundActorContextProvider>
  )
}

function EditorPanelWithDrawioMenu({
  setLayoutedModelApi,
}: {
  setLayoutedModelApi: (api: LayoutedModelApi | null) => void
}) {
  const { openMenu } = useDrawioContextMenu()
  return (
    <Box
      h="100%"
      onContextMenu={e => {
        e.preventDefault()
        openMenu(e)
      }}
      style={{ minHeight: 0 }}>
      <MonacoEditor setLayoutedModelApi={setLayoutedModelApi} />
    </Box>
  )
}
