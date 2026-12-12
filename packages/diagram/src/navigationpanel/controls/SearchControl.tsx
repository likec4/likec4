import { css, cx } from '@likec4/styles/css'
import { Box } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import {
  UnstyledButton,
} from '@mantine/core'
import {
  IconSearch,
} from '@tabler/icons-react'
import { isMacOs } from '@xyflow/system'
import { m } from 'motion/react'
import { useRef } from 'react'
import { useDiagram } from '../../hooks/useDiagram'

export function SearchControl() {
  const diagram = useDiagram()
  const isMac = isMacOs()

  const searchControlAnimation = useRef({
    initial: { opacity: 0, translateX: -10 },
    animate: { opacity: 1, translateX: 0 },
    exit: { opacity: 0, translateX: -20 },
    whileTap: {
      scale: 0.95,
      translateY: 1,
    },
  })

  return (
    <UnstyledButton
      component={m.button}
      layout="position"
      onClick={e => {
        e.stopPropagation()
        diagram.openSearch()
      }}
      {...searchControlAnimation.current}
      className={cx(
        'group',
        button({ size: 'sm' }),
        css({
          gap: 'xxs',
          paddingInline: 'sm',
          // a filled gray button: the fill is already one step above hover, only the text reacts
          backgroundColor: {
            base: 'control',
            _hover: 'control',
          },
          display: {
            base: 'none',
            '@/md': 'flex',
          },
        }),
      )}>
      <IconSearch size={14} stroke={2.5} />
      <Box
        css={{
          fontSize: 'xs',
          lineHeight: 'xs',
          // the label color of a control: `text.dimmed` drops below 4.5:1 on the gray fill
          color: 'control.text',
          _groupHover: {
            color: 'inherit',
          },
          whiteSpace: 'nowrap',
        }}>
        {isMac ? '⌘ + K' : 'Ctrl + K'}
      </Box>
    </UnstyledButton>
  )
}
