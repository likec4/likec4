import type { DocsFolder } from './docs-tree'
import { UnstyledButton } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { IconChevronRight } from '@tabler/icons-react'
import { useId, useMemo, useState } from 'react'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { DockBody } from '../ui/dock'
import { DocLink } from '../ui/DocLink'
import { docsTree } from './docs-tree'

/** Indent of a level, and of the first one from the edge of a row */
const LEVEL_INDENT = 16
const ROOT_INDENT = 8

/**
 * Left dock: the docs of the project in their folders. A doc opens in place of the diagram
 */
export function DocsTree() {
  const { docs } = useStore(useLikeC4ProjectContext().$docs)
  const tree = useMemo(() => docsTree(docs), [docs])
  return (
    <DockBody as="nav" aria-label="Docs" padding="2">
      <FolderContent folder={tree} level={0} />
    </DockBody>
  )
}

function FolderContent({ folder, level }: { folder: DocsFolder; level: number }) {
  return (
    <>
      {folder.folders.map(child => <Folder key={child.path} folder={child} level={level} />)}
      {folder.docs.map(doc => (
        <DocLink key={doc.id} doc={doc} style={{ paddingInlineStart: ROOT_INDENT + level * LEVEL_INDENT }} />
      ))}
    </>
  )
}

/** A folder starts open: the docs are what the dock is for */
function Folder({ folder, level }: { folder: DocsFolder; level: number }) {
  const [open, setOpen] = useState(true)
  const contentId = useId()
  return (
    <>
      <UnstyledButton
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen(!open)}
        display="flex"
        alignItems="center"
        gap="1"
        width="full"
        minHeight="[30px]"
        paddingInlineEnd="2"
        borderRadius="sm"
        textStyle="control"
        fontWeight="medium"
        color={{ base: 'text.dimmed', _hover: 'control.text.hover' }}
        backgroundColor={{ base: 'transparent', _hover: 'control.hover' }}
        textAlign="left"
        css={{
          '& > span': { truncate: true },
          '& > svg': { flex: 'none' },
          '&[aria-expanded=true] > svg': { transform: 'rotate(90deg)' },
        }}
        style={{ paddingInlineStart: ROOT_INDENT + level * LEVEL_INDENT }}
      >
        <IconChevronRight size={14} stroke={1.75} aria-hidden />
        <span>{folder.name}</span>
      </UnstyledButton>
      <div id={contentId} hidden={!open}>
        <FolderContent folder={folder} level={level + 1} />
      </div>
    </>
  )
}
