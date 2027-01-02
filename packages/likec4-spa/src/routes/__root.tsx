// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { $projects } from 'likec4:projects'
import type { PropsWithChildren } from 'react'
import { FramerMotionConfig, LikeC4MantineProvider } from '@likec4/diagram'
import { createRootRouteWithContext, HeadContent, stripSearchParams } from '@tanstack/react-router'
import { defaultTheme, pageTitle as title } from 'likec4:app-config'
import { CustomizationProvider } from 'likec4:customization'
import { ErrorComponent } from '../components/ErrorComponent'
import { LikeC4ProjectsContext } from '../context/LikeC4ProjectsContext'
import { resolveForceColorScheme, searchParamsSchema } from '../searchParams'

export type Context = {
  /**
   * All projects
   */
  $projects: typeof $projects
}

export const Route = createRootRouteWithContext<Context>()({
  validateSearch: searchParamsSchema,
  search: {
    middlewares: [
      stripSearchParams({
        padding: 20,
        theme: undefined,
        dynamic: undefined,
        diff: undefined,
        relationships: undefined,
        focusOnElement: undefined,
      }),
    ],
  },

  // Counted on every navigation: projects are added and removed while the dev server runs
  beforeLoad: ({ context: { $projects } }) => ({
    isSingleProject: $projects.get().length === 1,
  }),

  head: () => ({
    meta: [
      { title },
    ],
  }),
  errorComponent: ErrorComponent,
  shellComponent: RootShellComponent,
})

function RootShellComponent({ children }: PropsWithChildren) {
  const theme = Route.useSearch({
    select: (search) => search.theme,
  })
  // When ?theme= is explicitly set in URL, force that color scheme without
  // writing to localStorage. This preserves the user's manual preference
  // while allowing embeds to override the appearance via URL.
  const forceColorScheme = resolveForceColorScheme(theme)
  // When ?theme=auto is explicitly set, restore system preference even if
  // the build default is light or dark.
  const defaultColorScheme = theme === 'auto' ? 'auto' : defaultTheme
  return (
    <LikeC4MantineProvider
      defaultColorScheme={defaultColorScheme}
      {...(forceColorScheme && { forceColorScheme })}
    >
      <HeadContent />
      <FramerMotionConfig>
        <CustomizationProvider>
          <LikeC4ProjectsContext>
            {children}
          </LikeC4ProjectsContext>
        </CustomizationProvider>
      </FramerMotionConfig>
    </LikeC4MantineProvider>
  )
}
