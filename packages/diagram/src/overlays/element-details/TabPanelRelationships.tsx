import type { LikeC4Model } from '@likec4/core/model'
import { nameFromFqn } from '@likec4/core'
import {
  ActionIcon,
  Box,
  Group,
  Paper,
  Stack,
  Text,
  Tooltip as MantineTooltip,
  UnstyledButton,
} from '@mantine/core'
import { IconArrowRight, IconExternalLink, IconInfoCircle } from '@tabler/icons-react'
import { useSelector } from '@xstate/react'
import { useCallback, useRef } from 'react'
import { useDiagramEventHandlers } from '../../context/DiagramEventHandlers'
import { useDiagram } from '../../hooks'
import { useCurrentViewModel } from '../../hooks/useCurrentViewModel'
import { RelationshipsBrowser } from '../relationships-browser/RelationshipsBrowser'
import { useElementDetailsActorRef } from './actorContext'
import { relationshipsStats } from './relationships-stats'
import * as css from './TabPanelRelationships.css'

type RelationshipsTabPanelProps = {
  element: LikeC4Model.Element
}

const Tooltip = MantineTooltip.withProps({
  color: 'dark',
  fz: 'xs',
  openDelay: 600,
  closeDelay: 120,
  label: '',
  children: null,
  offset: 8,
  withinPortal: false,
})

export function TabPanelRelationships({
  element,
}: RelationshipsTabPanelProps) {
  const diagram = useDiagram()
  const view = useCurrentViewModel()
  const { onRelationshipBrowserScopeChange } = useDiagramEventHandlers()
  const browserRef = useRef<HTMLDivElement>(null)
  const delailsActor = useElementDetailsActorRef()
  const relationshipsBrowserActor = useSelector(
    delailsActor,
    useCallback(s => s.children[`${delailsActor.id}-relationships`], [delailsActor.id]),
  )

  const scope = useSelector(relationshipsBrowserActor, s => s?.context.scope ?? 'view')
  const isBrowserActive = useSelector(relationshipsBrowserActor, s => s?.hasTag('active') ?? false)
  const { incoming, outgoing, hidden } = relationshipsStats(element, view, scope)

  // The notice counts the card's element, while the browser may have navigated to another one
  const showAllRelationships = () => {
    if (!relationshipsBrowserActor) {
      return
    }
    if (relationshipsBrowserActor.getSnapshot().context.subject !== element.id) {
      relationshipsBrowserActor.send({ type: 'navigate.to', subject: element.id })
    }
    relationshipsBrowserActor.send({ type: 'change.scope', scope: 'global' })
    onRelationshipBrowserScopeChange?.('global')
    browserRef.current?.querySelector<HTMLInputElement>('input[type="radio"][value="global"]')?.focus()
  }

  return (
    <Stack gap={'xs'} pos={'relative'} w={'100%'} h={'100%'}>
      {(incoming.total + outgoing.total) > 0 && (
        <Group gap={'xs'} wrap="nowrap" align="center">
          <Box>
            <Group gap={8} mb={4} wrap="nowrap">
              <RelationshipsStat
                title="incoming"
                total={incoming.total}
                included={incoming.included}
              />
              <span className={css.arrowIcon}>
                <IconArrowRight style={{ width: 16 }} />
              </span>
              <Text className={css.fqn}>{nameFromFqn(element.id)}</Text>
              <span className={css.arrowIcon}>
                <IconArrowRight style={{ width: 16 }} />
              </span>
              <RelationshipsStat
                title="outgoing"
                total={outgoing.total}
                included={outgoing.included}
              />
            </Group>
          </Box>
          {hidden > 0 && (
            <Tooltip label="Current view does not include some relationships, click to show all">
              <UnstyledButton mt={'xs'} disabled={!isBrowserActive} onClick={showAllRelationships}>
                <div className={css.hiddenRelationships}>
                  <IconInfoCircle style={{ width: 14 }} />
                  <span>
                    {hidden} relationship{hidden > 1 ? 's are' : ' is'} hidden
                  </span>
                </div>
              </UnstyledButton>
            </Tooltip>
          )}
        </Group>
      )}

      <Box ref={browserRef} className={css.xyflow}>
        {relationshipsBrowserActor && (
          <>
            <RelationshipsBrowser actorRef={relationshipsBrowserActor} />
            <Box pos={'absolute'} top={12} right={12}>
              <ActionIcon
                size="md"
                variant="default"
                radius="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  const {
                    subject,
                    scope,
                    viewId,
                  } = relationshipsBrowserActor.getSnapshot().context
                  diagram.overlays().send({
                    type: 'open.relationshipsBrowser',
                    subject,
                    scope,
                    viewId,
                  })
                }}
              >
                <IconExternalLink stroke={1.6} style={{ width: '70%' }} />
              </ActionIcon>
            </Box>
          </>
        )}
      </Box>
    </Stack>
  )
}

function RelationshipsStat({
  title,
  total,
  included,
}: {
  title: string
  total: number
  included: number
}) {
  return (
    <Paper
      withBorder
      shadow="none"
      className={css.relationshipStat}
      px="md"
      py="xs"
      radius="md"
      mod={{
        zero: total === 0,
        missing: total !== included,
      }}>
      <Stack gap={4} align="flex-end">
        <div className={css.relationshipStatTitle}>
          {title}
        </div>
        <div className={css.relationshipStatValue}>
          {total !== included
            ? (
              <>
                {included} / {total}
              </>
            )
            : (
              <>
                {total}
              </>
            )}
        </div>
      </Stack>
    </Paper>
  )
}
