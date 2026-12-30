import type { EditorDock } from './editorDock'
import { styled } from '@likec4/styles/jsx'
import { IconArrowsDiagonal, IconArrowsDiagonalMinimize2, IconX } from '@tabler/icons-react'
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useState } from 'react'
import { EditorFooter, ProblemsBanner } from '../workspace/EditorProblems'
import { EDITOR_WIDTH, maxEditorWidth } from './editorDock'
import { Header } from './Header'
import { IconButton } from './ui'

/** Gap between the panels and the window edge, the same as in the docking shell (`2` = 8px) */
const GAP = 8
/** Height of the top bar, with its gaps */
const TOP = 52

/**
 * Layout of the playground (see "Playground" in the "LikeC4 shell prototype" artifact):
 * the top bar over the whole width, the editor in a panel on the left, the diagram in the rest of the window.
 * The editor can close, or cover the whole page.
 */
export function PlaygroundLayout({ editor, files, editorBody, diagram }: {
  editor: EditorDock
  /** The tabs of the files, in the header of the editor */
  files: ReactNode
  editorBody: ReactNode
  diagram: ReactNode
}) {
  const [resizing, setResizing] = useState(false)
  const [problemsOpen, setProblemsOpen] = useState(false)
  // the banner over the diagram lists the problems in the editor
  const showProblems = () => {
    if (editor.mode === 'closed') {
      editor.toggle()
    }
    setProblemsOpen(true)
  }
  const style = { '--editor-width': `${editor.width}px` } as CSSProperties

  return (
    <Page style={style} data-editor={editor.mode} {...resizing && { 'data-resizing': '' }}>
      <Header editor={editor} />

      <DiagramArea aria-hidden={editor.mode === 'full' || undefined}>
        {diagram}
        <ProblemsBanner onShow={showProblems} />
      </DiagramArea>

      <EditorPanel aria-label="Editor" inert={editor.mode === 'closed'}>
        <EditorHeader>
          {files}
          {!editor.narrow && (
            <IconButton
              type="button"
              aria-label={editor.mode === 'full' ? 'Back to split view' : 'Expand editor to the whole page'}
              title={editor.mode === 'full' ? 'Back to split view' : 'Expand editor to the whole page'}
              onClick={editor.toggleFull}
            >
              {editor.mode === 'full'
                ? <IconArrowsDiagonalMinimize2 size={15} stroke={1.5} />
                : <IconArrowsDiagonal size={15} stroke={1.5} />}
            </IconButton>
          )}
          <IconButton type="button" aria-label="Close editor" onClick={editor.close}>
            <IconX size={15} stroke={1.5} />
          </IconButton>
        </EditorHeader>
        <EditorBody>{editorBody}</EditorBody>
        <EditorFooter problemsOpen={problemsOpen} onProblemsOpenChange={setProblemsOpen} />
      </EditorPanel>

      {editor.mode === 'open' && <ResizeHandle editor={editor} onResizing={setResizing} />}
    </Page>
  )
}

/**
 * The edge of the editor: drag it, or move it with the arrow keys; a double click puts the width back
 */
function ResizeHandle({ editor, onResizing }: { editor: EditorDock; onResizing: (resizing: boolean) => void }) {
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) {
      return
    }
    e.preventDefault()
    const handle = e.currentTarget
    handle.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startWidth = editor.width
    onResizing(true)
    const onMove = (ev: globalThis.PointerEvent) => editor.resize(startWidth + ev.clientX - startX)
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      onResizing(false)
    }
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 80 : 16
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault()
        editor.resize(editor.width - step)
        break
      case 'ArrowRight':
        e.preventDefault()
        editor.resize(editor.width + step)
        break
      case 'Home':
        e.preventDefault()
        editor.resize(EDITOR_WIDTH.min)
        break
      case 'End':
        e.preventDefault()
        editor.resize(maxEditorWidth())
        break
    }
  }
  return (
    <Handle
      role="separator"
      aria-label="Resize editor"
      aria-orientation="vertical"
      aria-valuemin={EDITOR_WIDTH.min}
      aria-valuemax={maxEditorWidth()}
      aria-valuenow={editor.width}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => editor.resize(EDITOR_WIDTH.default)}
    />
  )
}

const ease = '[cubic-bezier(0.2, 0, 0, 1)]'

const Page = styled('div', {
  base: {
    layerStyle: 'surface.canvas',
    position: 'fixed',
    inset: '0',
    overflow: 'hidden',
  },
})

/** The diagram: right of the editor, under the top bar */
const DiagramArea = styled('main', {
  base: {
    position: 'absolute',
    top: `[${TOP}px]`,
    right: '0',
    bottom: '0',
    left: `[calc(var(--editor-width) + ${GAP * 2}px)]`,
    transitionProperty: 'left, opacity',
    transitionDuration: '[300ms]',
    transitionTimingFunction: ease,
    '[data-editor=closed] > &': {
      left: '0',
    },
    '[data-editor=full] > &': {
      opacity: '0',
      pointerEvents: 'none',
    },
    '[data-resizing] > &': {
      transitionDuration: '[0ms]',
    },
    _motionReduce: {
      transitionDuration: '[0ms]',
    },
  },
})

const EditorPanel = styled('aside', {
  base: {
    layerStyle: 'surface.panel',
    position: 'absolute',
    zIndex: '[1]',
    top: `[${TOP}px]`,
    bottom: `[${GAP}px]`,
    left: `[${GAP}px]`,
    width: '[var(--editor-width)]',
    maxWidth: `[calc(100% - ${GAP * 2}px)]`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    transitionProperty: 'width, max-width, opacity, translate',
    transitionDuration: '[300ms]',
    transitionTimingFunction: ease,
    // closed: slides out past the edge and fades
    '[data-editor=closed] > &': {
      opacity: '0',
      translate: `[calc(-100% - ${GAP}px) 0]`,
      pointerEvents: 'none',
    },
    '[data-editor=full] > &': {
      width: `[calc(100% - ${GAP * 2}px)]`,
    },
    '[data-resizing] > &': {
      transitionDuration: '[0ms]',
    },
    _motionReduce: {
      transitionDuration: '[0ms]',
    },
  },
})

const EditorHeader = styled('div', {
  base: {
    flex: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: '1',
    padding: '1.5',
    borderBottom: 'subtle',
  },
})

const EditorBody = styled('div', {
  base: {
    flex: '1',
    minHeight: '0',
    position: 'relative',
  },
})

/** In the gap between the editor and the diagram */
const Handle = styled('div', {
  base: {
    position: 'absolute',
    zIndex: '[1]',
    top: `[${TOP}px]`,
    bottom: `[${GAP}px]`,
    left: `[calc(var(--editor-width) + ${GAP}px)]`,
    width: `[${GAP}px]`,
    cursor: '[ew-resize]',
    touchAction: 'none',
    outline: 'none',
    _after: {
      content: '""',
      position: 'absolute',
      top: '0',
      bottom: '0',
      left: '[3px]',
      width: '[2px]',
      borderRadius: '[1px]',
      backgroundColor: 'transparent',
      transitionProperty: 'background-color',
      transitionDuration: '[150ms]',
    },
    '&:is(:hover, :focus-visible)::after, [data-resizing] > &::after': {
      backgroundColor: 'border.focus',
    },
  },
})
