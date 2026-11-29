import type { ProjectId } from '@likec4/core'
import type { PropsWithChildren } from 'react'
import { LikeC4ProjectsProvider, useCallbackRef } from '@likec4/diagram'
import { useNavigate } from '@tanstack/react-router'
import { useLikeC4Projects } from 'likec4:projects'

export function LikeC4ProjectsContext({ children }: PropsWithChildren) {
  const projects = useLikeC4Projects()
  const navigate = useNavigate()
  const onProjectChange = useCallbackRef((projectId: ProjectId) => {
    navigate({
      to: '/project/$projectId/',
      params: { projectId },
    }).catch(console.error)
  })
  if (projects.length < 2) {
    return <>{children}</>
  }
  return (
    <LikeC4ProjectsProvider
      projects={projects}
      onProjectChange={onProjectChange}
    >
      {children}
    </LikeC4ProjectsProvider>
  )
}
