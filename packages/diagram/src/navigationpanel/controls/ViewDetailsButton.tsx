import { css, cx } from '@likec4/styles/css'
import { Box, HStack } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import {
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import {
  IconId,
  IconLink,
} from '@tabler/icons-react'
import * as m from 'motion/react-m'
import { useRef } from 'react'
import { clamp } from 'remeda'
import { FloatingWindow } from '../../components/FloatingWindow'
import { useRootContainer } from '../../context'
import { useIsComparingLayouts } from '../../context/ComparingLayoutsContext'
import { ViewDetailsWindow } from '../windows/ViewDetailsWindow'

type ViewDetailsButtonProps = {
  linksCount: number
  onOpen: () => void
}

export function ViewDetailsButton({ linksCount, onOpen }: ViewDetailsButtonProps) {
  const { ref: rootRef } = useRootContainer()
  const [opened, handlers] = useDisclosure(false)
  const isComparing = useIsComparingLayouts()

  const initialsRef = useRef({
    dimensions: {
      initialWidth: 200,
      initialHeight: 200,
    },
    initialPosition: {
      top: 65,
      left: 32,
    },
  })

  const toggle = () => {
    if (opened) {
      handlers.close()
    } else {
      const rootElement = rootRef.current
      if (rootElement) {
        const viewport = rootElement.getBoundingClientRect()
        const panelRect = rootElement.querySelector('[data-panel="navigation"]')?.getBoundingClientRect()

        let height = viewport.height - 80
        // Bottom-left aligned to navigation panel
        if (panelRect) {
          initialsRef.current.initialPosition.top = panelRect.bottom + 10
          initialsRef.current.initialPosition.left = panelRect.left + 55 // to avoid overlapping with editor panel
          height = viewport.height - (panelRect.top - viewport.top + panelRect.height) - 32
        }

        initialsRef.current.dimensions.initialHeight = Math.max(100, height)
        initialsRef.current.dimensions.initialWidth = clamp(viewport.width * 0.3, { min: 250, max: 500 })
      }
      handlers.open()
      onOpen()
    }
  }

  return (
    <>
      <ViewDetailsCardTrigger linksCount={linksCount} onClick={toggle} opened={opened} />
      {opened && (
        <FloatingWindow
          windowId={'view-details'}
          {...initialsRef.current}
          style={isComparing ?
            {
              opacity: 0.35,
              pointerEvents: 'none',
            } :
            undefined}
          onClose={handlers.close}>
          <ViewDetailsWindow />
        </FloatingWindow>
      )}
    </>
  )
}

const ViewDetailsCardTrigger = (
  { linksCount, onClick, opened }: { linksCount: number; onClick: () => void; opened: boolean },
) => (
  <UnstyledButton
    component={m.button}
    layout="position"
    aria-pressed={opened}
    whileTap={{
      scale: 0.95,
      translateY: 1,
    }}
    onClick={e => {
      e.stopPropagation()
      onClick()
    }}
    className={cx(
      'group',
      button({ size: 'sm' }),
      css({
        gap: '2',
        display: {
          base: 'none',
          '@/xs': 'flex',
        },
      }),
    )}>
    <IconId size={16} stroke={1.8} />
    {linksCount > 0 && (
      <HStack gap="0.5">
        <IconLink size={14} stroke={2} />
        <Box
          css={{
            textStyle: 'count',
            color: 'inherit',
          }}>
          {linksCount}
        </Box>
      </HStack>
    )}
  </UnstyledButton>
)
