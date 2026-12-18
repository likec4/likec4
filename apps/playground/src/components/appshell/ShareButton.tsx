import { usePlaygroundSnapshot, usePlaygroundWorkspace } from '$hooks/usePlayground'
import { useWorkspaces } from '$hooks/useWorkspaces'
import { css } from '@likec4/styles/css'
import { styled, VStack } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import {
  Alert as MantineAlert,
  Button as MantineButton,
  Popover,
  Stack,
  Text,
} from '@mantine/core'
import { IconShare2 } from '@tabler/icons-react'
import { useState } from 'react'
import { SharePlaygroundForm } from './SharePlaygroundForm'

const Button = MantineButton.withProps({
  size: 'xs',
  px: 'xs',
})

/** The main action of the top bar */
const ShareTrigger = styled('button', button)

const Alert = MantineAlert.withProps({
  title: 'Playground has errors',
  color: 'red',
  radius: 'sm',
  classNames: {
    root: css({
      maxW: '[400px]',
      padding: 'xs',
    }),
    body: css({
      gap: '[1px]',
    }),
    label: css({
      fontSize: 'xs',
    }),
  },
})

export function ShareButton() {
  const { diagnosticErrors } = usePlaygroundSnapshot(s => ({
    diagnosticErrors: s.context.diagnosticErrors as readonly string[],
  }))
  const hasErrors = diagnosticErrors.length > 0

  const { isExample } = usePlaygroundWorkspace()
  const [examplePopoverOpened, setExamplePopoverOpened] = useState(false)

  const [, {
    createNewFromCurrent,
  }] = useWorkspaces()

  if (isExample) {
    return (
      <Popover
        opened={examplePopoverOpened}
        withOverlay
        overlayProps={{
          opacity: 0,
        }}
        position="bottom-end"
        withArrow
        arrowPosition="center"
        onDismiss={() => setExamplePopoverOpened(false)}
        shadow="md" //
      >
        <Popover.Target>
          <ShareTrigger type="button" variant="accent" size="sm" onClick={() => setExamplePopoverOpened(true)}>
            <IconShare2 size={14} stroke={1.75} />
            Share
          </ShareTrigger>
        </Popover.Target>
        <Popover.Dropdown p={'sm'}>
          <Stack align="flex-start">
            <Text fz={'sm'}>You can share your own playgrounds</Text>
            <Button
              variant="filled"
              onClick={() => {
                setExamplePopoverOpened(false)
                createNewFromCurrent()
              }}>
              Copy current...
            </Button>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    )
  }

  return (
    <Popover
      withOverlay
      position="bottom-end"
      withArrow
      arrowPosition="center"
      shadow="md"
      keepMounted={false}
    >
      <Popover.Target>
        <ShareTrigger type="button" variant="accent" size="sm">
          <IconShare2 size={14} stroke={1.75} />
          Share
        </ShareTrigger>
      </Popover.Target>
      <Popover.Dropdown p={'md'}>
        <VStack gap={'md'} alignItems={'flex-start'}>
          {hasErrors
            ? (
              <Alert title="Playground has errors">
                {diagnosticErrors.map((e) => <Text fz={'2xs'} key={e} truncate>{e}</Text>)}
              </Alert>
            )
            : <SharePlaygroundForm />}
        </VStack>
      </Popover.Dropdown>
    </Popover>
  )
}
