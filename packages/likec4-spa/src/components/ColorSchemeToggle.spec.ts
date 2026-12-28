// SPDX-License-Identifier: MIT

import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ColorSchemeToggle } from './ColorSchemeToggle'

type SearchParams = Record<string, unknown>
type NavigateOptions = {
  to: string
  search: (prev: SearchParams) => SearchParams
  replace: boolean
}

const navigate = vi.fn<(options: NavigateOptions) => Promise<void>>()
const setColorScheme = vi.fn<(scheme: 'light' | 'dark') => void>()
let urlTheme: 'light' | 'dark' | undefined
let onClick: (() => void) | undefined

vi.mock('@mantine/core', () => ({
  UnstyledButton: (props: { onClick: () => void }) => {
    onClick = props.onClick
    return null
  },
  useComputedColorScheme: () => 'dark',
  useMantineColorScheme: () => ({ setColorScheme }),
}))

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  useSearch: () => ({ theme: urlTheme }),
}))

function clickToggle() {
  renderToStaticMarkup(React.createElement(ColorSchemeToggle))
  onClick?.()
}

describe('ColorSchemeToggle', () => {
  beforeEach(() => {
    onClick = undefined
    navigate.mockReset().mockResolvedValue()
    setColorScheme.mockReset()
  })

  it('should set the color scheme when the URL does not force it', () => {
    urlTheme = undefined

    clickToggle()

    expect(setColorScheme).toHaveBeenCalledWith('light')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('should stay on the current route and drop only the theme when the URL forces it', () => {
    urlTheme = 'dark'

    clickToggle()

    expect(navigate).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: './', replace: true }))
    const search = navigate.mock.lastCall?.[0].search
    expect(search?.({ theme: 'dark', padding: 20 })).toEqual({ theme: undefined, padding: 20 })
  })
})
