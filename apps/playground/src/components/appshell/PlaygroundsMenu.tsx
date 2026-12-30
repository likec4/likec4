import { useWorkspaces } from '$/hooks/useWorkspaces'
import { usePlaygroundWorkspace } from '$hooks/usePlayground'
import { useWorkspaceIdFromRoute } from '$hooks/useWorkspaceIdFromRoute'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import {
  ActionIcon,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuTarget,
} from '@mantine/core'
import { IconCheck, IconChevronDown, IconCopy, IconPlus, IconTrash } from '@tabler/icons-react'
import { Link, useRouter } from '@tanstack/react-router'
import { type ComponentPropsWithoutRef, forwardRef } from 'react'

/**
 * The examples, in the order of the menu, with what each shows
 */
const ExampleItems = [
  { id: 'tutorial', name: 'Tutorial', hint: 'Getting started, one view' },
  { id: 'bigbank', name: 'BigBank', hint: 'C4 classic: context, containers, components' },
  { id: 'dynamic', name: 'Dynamic view', hint: 'Steps, parallel and nested flows' },
  { id: 'deployment', name: 'Deployments', hint: 'Environments and deployment views' },
  { id: 'demo-rank', name: 'Ranks', hint: 'Layout hints with rank' },
  { id: 'diff', name: 'Model diff', hint: 'Compare as-is and to-be' },
] as const

/**
 * Title of the playground in the top bar: the short name of an example, else its own title
 */
function usePlaygroundName(): string {
  const workspaceId = useWorkspaceIdFromRoute()
  const { workspaceTitle } = usePlaygroundWorkspace()
  return ExampleItems.find(e => e.id === workspaceId)?.name ?? workspaceTitle
}

/** "Playground / title": opens the menu of playgrounds */
const MenuButton = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<typeof TitleButton> & { name: string }>(
  ({ name, ...props }, ref) => (
    <TitleButton ref={ref} type="button" {...props}>
      {/* narrow: the title only */}
      <styled.span color="text.dimmed" fontWeight="normal" hideBelow="sm">Playground</styled.span>
      <styled.span color="text.dimmed" hideBelow="sm" aria-hidden>/</styled.span>
      <styled.span truncate>{name}</styled.span>
      <IconChevronDown size={13} stroke={2} opacity={0.6} style={{ flex: 'none' }} />
    </TitleButton>
  ),
)
MenuButton.displayName = 'MenuButton'

/**
 * The menu of playgrounds: a new one, a copy of this one, the examples and the saved ones
 */
export function PlaygroundsMenu() {
  const router = useRouter()
  const workspaceId = useWorkspaceIdFromRoute()
  const name = usePlaygroundName()

  const [workspaces, {
    createNewFromBlank,
    createNewFromCurrent,
    removeWorkspace,
  }] = useWorkspaces()

  return (
    <Menu shadow="md" position="bottom-start" width={264}>
      <MenuTarget>
        <MenuButton name={name} />
      </MenuTarget>

      <MenuDropdown>
        <MenuItem leftSection={<IconPlus size={15} stroke={1.5} />} onClick={() => createNewFromBlank()}>
          New blank playground
        </MenuItem>
        <MenuItem leftSection={<IconCopy size={15} stroke={1.5} />} onClick={() => createNewFromCurrent()}>
          Copy current
        </MenuItem>
        <MenuDivider />
        <MenuLabel>Examples</MenuLabel>
        {ExampleItems.map(example => (
          <MenuItem
            key={example.id}
            {...workspaceId === example.id && {
              'aria-current': 'page',
              rightSection: <IconCheck size={14} stroke={2} aria-hidden />,
            }}
            renderRoot={(props) => (
              <Link
                to={'/w/$workspaceId/$viewId/'}
                reloadDocument
                params={{ workspaceId: example.id, viewId: 'index' }}
                {...props} />
            )}>
            <span className={exampleNameClass}>{example.name}</span>
            <span className={exampleHintClass}>{example.hint}</span>
          </MenuItem>
        ))}

        {workspaces.length > 0 && (
          <>
            <MenuDivider />
            <MenuLabel>Saved</MenuLabel>
          </>
        )}
        {workspaces.map(({ key, name, title }) => (
          <MenuItem
            key={key}
            {...workspaceId === name && { 'aria-current': 'page' }}
            renderRoot={(props) => (
              <Link
                to={'/w/$workspaceId/$viewId/'}
                reloadDocument
                params={{ workspaceId: name, viewId: 'index' }}
                {...props} />
            )}
            rightSection={
              <ActionIcon
                variant="subtle"
                color="red"
                size="sm"
                aria-label={`Delete ${title}`}
                onClick={e => {
                  e.preventDefault()
                  e.stopPropagation()
                  removeWorkspace(name)
                  if (workspaceId === name) {
                    void router.navigate({
                      to: '/w/$workspaceId/$viewId/',
                      reloadDocument: true,
                      params: {
                        workspaceId: 'tutorial',
                        viewId: 'index',
                      },
                    })
                  }
                }}>
                <IconTrash size={14} />
              </ActionIcon>
            }
          >
            {title}
          </MenuItem>
        ))}
      </MenuDropdown>
    </Menu>
  )
}

const TitleButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    textStyle: 'control',
    fontWeight: 'medium',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    minWidth: '0',
    maxWidth: '[320px]',
    height: '[28px]',
    paddingInline: '2',
    borderRadius: 'sm',
    color: 'text',
  }),
})

const exampleNameClass = css({
  display: 'block',
  color: 'text',
})

const exampleHintClass = css({
  display: 'block',
  textStyle: 'caption',
  color: 'text.dimmed',
})
