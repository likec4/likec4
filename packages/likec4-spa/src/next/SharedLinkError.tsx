import type { ProjectId, ViewId } from '@likec4/core/types'
import type { SharedLinkProblem } from './state/shared-tab'
import { HStack, styled, VStack } from '@likec4/styles/jsx'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useNavigate } from '@tanstack/react-router'
import { RecipeButton } from './ui/buttons'

const reasons: Record<SharedLinkProblem, string> = {
  damaged: 'A part of it is missing or changed. Copy the whole link again, or ask for a new one.',
  otherVersion: 'It was made in another version of LikeC4, which this one does not understand. Ask for a new link.',
}

/**
 * In place of the shell, for a shared link that cannot be read: why, and the way to its view
 */
export function SharedLinkError({ problem, projectId, viewId }: {
  problem: SharedLinkProblem
  projectId: ProjectId
  viewId: ViewId
}) {
  const navigate = useNavigate()
  return (
    <styled.main display="grid" placeItems="center" width="full" height="full" padding="4">
      <VStack
        role="alert"
        alignItems="flex-start"
        gap="3"
        maxWidth="[440px]"
        padding="6"
        layerStyle="surface.panel"
      >
        <HStack gap="2">
          <IconAlertTriangle size={18} stroke={1.5} aria-hidden style={{ flex: 'none' }} />
          <styled.h1 margin="0" textStyle="sectionTitle">This link cannot be opened</styled.h1>
        </HStack>
        <styled.p margin="0" textStyle="body">{reasons[problem]}</styled.p>
        <HStack gap="2" marginTop="2">
          <RecipeButton
            size="sm"
            onClick={() =>
              void navigate({ to: '/project/$projectId/next/$viewId/', params: { projectId, viewId }, replace: true })}
          >
            Open the view without it
          </RecipeButton>
        </HStack>
      </VStack>
    </styled.main>
  )
}
