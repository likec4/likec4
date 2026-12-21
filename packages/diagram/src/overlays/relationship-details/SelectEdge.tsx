import type { DiagramEdge, DiagramView } from '@likec4/core'
import {
  Box,
  Button,
  Popover,
  PopoverDropdown,
  PopoverTarget,
  ScrollAreaAutosize,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { IconArrowRight, IconSelector } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { useRelationshipDetails } from './hooks'
import * as css from './SelectEdge.css'

export const SelectEdge = ({
  edge,
  view,
}: {
  edge: DiagramEdge
  view: DiagramView
  // onSelect: (id: Fqn) => void
}) => {
  const browser = useRelationshipDetails()
  const viewport = useRef<HTMLDivElement>(null)
  // Controlled: the dropdown takes no focus, and Mantine closes it on Escape only from inside
  const [opened, setOpened] = useState(false)
  // While open, Escape closes it wherever the focus is (the overlay, or the layer of an app, leaves it to the picker)
  useEffect(() => {
    if (!opened) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpened(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [opened])

  const edgeSource = view.nodes.find(n => n.id === edge.source)
  const edgeTarget = view.nodes.find(n => n.id === edge.target)

  const edges = view.edges.flatMap(edge => {
    const source = view.nodes.find(n => n.id === edge.source)
    const target = view.nodes.find(n => n.id === edge.target)
    if (source && target) {
      return {
        id: edge.id,
        source,
        target,
        label: edge.label,
      }
    }
    return []
  })

  if (!edgeSource || !edgeTarget || edges.length === 0) {
    return null
  }

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="bottom-start"
      shadow="md"
      keepMounted
      withinPortal={false}
      closeOnClickOutside
      clickOutsideEvents={['pointerdown', 'mousedown', 'click']}
      onOpen={() => {
        setTimeout(() => {
          const item = viewport.current?.querySelector(`[data-edge-id="${edge.id}"]`)
          item?.scrollIntoView({ behavior: 'instant', block: 'nearest' })
        }, 100)
      }}
    >
      <PopoverTarget>
        <Button
          size="xs"
          variant="default"
          fw={'500'}
          style={{ padding: '0.25rem 0.75rem' }}
          rightSection={<IconSelector size={16} />}
          // controlled, the target leaves the toggle to the owner
          onClick={() => setOpened(o => !o)}
        >
          <Box
            className={css.edgeSource}
            maw={160}
            p={0}
            mod={{
              'likec4-color': edgeSource.color,
            }}
          >
            <Text component="span" truncate>{edgeSource.title}</Text>
          </Box>
          <ThemeIcon variant="transparent" size={'xs'} className={css.arrowIcon}>
            <IconArrowRight style={{ width: '80%' }} />
          </ThemeIcon>
          <Box
            className={css.edgeTarget}
            maw={160}
            p={0}
            mod={{
              'likec4-color': edgeTarget.color,
            }}
          >
            <Text component="span" truncate>{edgeTarget.title}</Text>
          </Box>
        </Button>
      </PopoverTarget>
      <PopoverDropdown p={0} miw={250} maw={400}>
        <ScrollAreaAutosize className={css.scrollArea} scrollbars="y" type="never" viewportRef={viewport}>
          <Box className={css.edgeGrid} p="xs" maw={400}>
            {edges.map(e => (
              <div
                key={e.id}
                className={css.edgeRow}
                data-selected={e.id === edge.id}
                onClick={event => {
                  event.stopPropagation()
                  setOpened(false)
                  browser.navigateTo(e.id)
                }}>
                <Box
                  className={css.edgeSource}
                  mod={{
                    'edge-id': e.id,
                    'likec4-color': e.source.color,
                  }}
                >
                  <Text component="span" truncate>{e.source.title}</Text>
                </Box>
                <Box className={css.edgeArrow}>
                  <ThemeIcon variant="transparent" size={'xs'} className={css.arrowIcon}>
                    <IconArrowRight style={{ width: '80%' }} />
                  </ThemeIcon>
                </Box>
                <Box
                  className={css.edgeTarget}
                  mod={{
                    'likec4-color': e.target.color,
                  }}
                >
                  <Text component="span" truncate>{e.target.title}</Text>
                </Box>
                <Box className={css.edgeLabel}>
                  <Text component="span" truncate>{e.label || 'untitled'}</Text>
                </Box>
              </div>
            ))}
          </Box>
        </ScrollAreaAutosize>
      </PopoverDropdown>
    </Popover>
  )
}
