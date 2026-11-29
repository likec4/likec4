import type { ReactNode } from 'react'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ViewEditor } from './ViewEditor'

const testState = vi.hoisted(() => ({
  view: null as null | { id: string },
  compareView: null as null | { id: string },
}))

vi.mock('@likec4/diagram', () => ({
  createLikeC4Editor: <T>(callbacks: T) => callbacks,
  LikeC4Diagram: () => React.createElement('div', { 'data-testid': 'diagram' }),
  // A null editor turns editing off
  LikeC4EditorProvider: ({ editor, children }: { editor: unknown; children: ReactNode }) =>
    editor ? React.createElement('div', { 'data-testid': 'editor' }, children) : children,
}))

vi.mock('@likec4/vite-plugin/internal', () => ({ openSourceInEditor: vi.fn<() => void>() }))

vi.mock('@mantine/hooks', () => ({ useCallbackRef: <T>(fn: T) => fn }))

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn<() => void>(),
  useSearch: () => ({}),
}))

vi.mock('likec4:app-config', () => ({ isDevelopment: false }))

vi.mock('likec4:rpc', () => ({ isAIAvailable: false, likec4rpc: {} }))

vi.mock('../aichat', () => ({ LazyAIChat: () => null }))

vi.mock('../components/model-diff/CompareModelProvider', () => ({
  CompareModelProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('../components/model-diff/ModelDiffPanel', () => ({
  ModelDiffPanel: () => React.createElement('div', { 'data-testid': 'diff-panel' }),
}))

vi.mock('../hooks', () => ({
  useViewContext: () => ({
    projectId: 'default',
    viewId: 'refund',
    setLayoutType: vi.fn<() => void>(),
    $likec4model: {},
    view: testState.compareView ?? testState.view,
    compareView: testState.compareView,
    isComparing: testState.compareView !== null,
  }),
}))

vi.mock('../relationship-browser/scope', () => ({
  useRelationshipBrowserScope: () => ['view', vi.fn<() => void>()],
}))

vi.mock('./ViewReact', () => ({
  FocusElementFromUrl: () => null,
  ListenForDiagramStateChanges: () => null,
  OpenRelationshipBrowserFromUrl: () => null,
  ViewNotFoundOrDiffPanel: () => React.createElement('div', { 'data-testid': 'not-found-or-diff' }),
}))

const render = () => renderToStaticMarkup(React.createElement(ViewEditor))

describe('ViewEditor', () => {
  beforeEach(() => {
    testState.view = null
    testState.compareView = null
  })

  it('renders a view introduced by a diff with the editor off', () => {
    testState.compareView = { id: 'refund' }

    const markup = render()

    expect(markup).toContain('data-testid="diagram"')
    expect(markup).not.toContain('data-testid="editor"')
    expect(markup).not.toContain('data-testid="not-found-or-diff"')
  })

  it('renders not found or the diff panel when there is no saved view and no compare view', () => {
    const markup = render()

    expect(markup).toContain('data-testid="not-found-or-diff"')
    expect(markup).not.toContain('data-testid="diagram"')
  })

  it('renders a saved view inside the editor', () => {
    testState.view = { id: 'refund' }

    const markup = render()

    expect(markup).toMatch(/data-testid="editor"><div data-testid="diagram"/)
    expect(markup).not.toContain('data-testid="not-found-or-diff"')
  })
})
