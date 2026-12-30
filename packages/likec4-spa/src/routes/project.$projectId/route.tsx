import type { ProjectDocs, ProjectId } from '@likec4/core/types'
import { Button, Container, Stack, Title } from '@mantine/core'
import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router'
import { pageTitle } from 'likec4:app-config'
import { loadDiffs } from 'likec4:diffs'
import { loadDocs } from 'likec4:docs'
import { loadProjectIcons } from 'likec4:icons'
import { loadModel } from 'likec4:model'
import { atom } from 'nanostores'
import { prop } from 'remeda'
import { z } from 'zod'
import { ErrorComponent } from '../../components/ErrorComponent'
import { ViewOutlet } from '../../components/ViewOutlet'
import { LikeC4ProjectContext } from '../../context/LikeC4ProjectContext'

export const Route = createFileRoute('/project/$projectId')({
  params: z.object({
    projectId: z.string().transform((v) => v as ProjectId),
  }),
  beforeLoad: ({ params, context: { $projects } }) => {
    const project = $projects.get().find((p) => p.id === params.projectId)
    if (!project) {
      throw notFound()
    }
    return ({
      projectId: params.projectId,
    })
  },
  loader: async ({ context }) => {
    const projectId = context.projectId
    const [$likec4model, $diffs, $docs, IconRenderer] = await Promise.all([
      loadModel(projectId).then(prop('$likec4model')).catch((error) => {
        console.error(`Failed to load model for project ${projectId}`, error)
        throw notFound()
      }),
      loadDiffs(projectId).then(prop('$diffs')).catch((error) => {
        console.error(`Failed to load diffs for project ${projectId}`, error)
        // Return empty diffs and views to avoid breaking the UI
        return atom({ diffs: [], views: {} })
      }),
      loadDocs(projectId).then(prop('$docs')).catch((error) => {
        console.error(`Failed to load docs for project ${projectId}`, error)
        return atom<ProjectDocs>({ docs: [], mentions: { elements: {}, views: {} } })
      }),
      loadProjectIcons(projectId).catch((error) => {
        console.error(`Failed to load icons for project ${projectId}`, error)
        return null
      }),
    ])
    return {
      $model: $likec4model,
      $diffs,
      $docs,
      IconRenderer,
      projectId,
    }
  },
  head: ({ loaderData }) => {
    const projectTitle = loaderData?.$model.get().project.title
    if (!projectTitle) {
      return {}
    }
    return {
      meta: [
        { title: `${projectTitle} - ${pageTitle}` },
      ],
    }
  },
  component: RouteComponent,
  errorComponent: ErrorComponent,
  notFoundComponent: () => (
    <ViewOutlet>
      <Container py={'xl'}>
        <Stack align="flex-start">
          <Title>Project not found</Title>
          <Button component={Link} to="/" search size="md">Open overview</Button>
        </Stack>
      </Container>
    </ViewOutlet>
  ),
})

function RouteComponent() {
  const data = Route.useLoaderData()
  return (
    <ViewOutlet>
      <LikeC4ProjectContext {...data}>
        <Outlet />
      </LikeC4ProjectContext>
    </ViewOutlet>
  )
}
