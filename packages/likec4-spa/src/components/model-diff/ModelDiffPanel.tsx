import type { CompareViewMode } from '@likec4/core/compute-view'
import { type ViewId, DiffId } from '@likec4/core/types'
import { token } from '@likec4/styles/tokens'
import { Box, Group, Paper, SegmentedControl, Select, Stack, Text } from '@mantine/core'
import { useStore } from '@nanostores/react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { shallowEqual } from 'fast-equals'
import { computed } from 'nanostores'
import { memo, useEffect, useMemo } from 'react'
import { useLikeC4ProjectContext } from '../../context/safeCtx'

const NoDiff = '__as-is__'

function viewStatus(existsOnlyInDiff: boolean, changed: boolean): string {
  switch (true) {
    case existsOnlyInDiff:
      return 'This view exists only in this diff'
    case changed:
      return 'This view is changed by the diff'
    default:
      return 'This view is not changed by the diff'
  }
}

const compareModes: Array<{ value: CompareViewMode; label: string }> = [
  { value: 'as-is', label: 'As-is' },
  { value: 'changes', label: 'Changes' },
  { value: 'to-be', label: 'To-be' },
]

const legend = [
  { label: 'added', color: token.var('colors.likec4.diff.added'), style: 'solid' },
  { label: 'removed', color: token.var('colors.likec4.diff.removed'), style: 'dashed' },
  { label: 'modified', color: token.var('colors.likec4.diff.modified'), style: 'dashed' },
] as const

/**
 * A view that only a diff introduces opens with that diff selected,
 * if exactly one diff introduces it and no diff is selected yet.
 * Call it only where the view has neither a saved view nor a compare view.
 */
export function useSelectOwnerDiff(owners: ReadonlyArray<DiffId>) {
  const navigate = useNavigate()
  const diffParam = useSearch({
    from: '__root__',
    select: (search) => search.diff ?? null,
  })
  const { selectDiff, $diffState } = useLikeC4ProjectContext()
  const { diffId } = useStore($diffState)
  const owner = owners.length === 1 ? owners[0] : undefined
  useEffect(() => {
    if (!owner || diffParam || diffId) {
      return
    }
    selectDiff(owner)
    void navigate({
      to: './',
      replace: true,
      search: (prev) => ({ ...prev, diff: owner }),
    })
  }, [owner, diffParam, diffId, selectDiff, navigate])
}

/**
 * Model state selector (as-is or a diff) and compare mode.
 * Renders nothing if the project has no diffs.
 */
export const ModelDiffPanel = memo(({ viewId }: { viewId: ViewId }) => {
  const hasDiffs = useStore(useLikeC4ProjectContext().$hasDiffs)
  if (!hasDiffs) {
    return null
  }
  return <ModelDiffPanelContent viewId={viewId} />
})
ModelDiffPanel.displayName = 'ModelDiffPanel'

function ModelDiffPanelContent({ viewId }: { viewId: ViewId }) {
  const { selectDiff, selectCompareMode, $diffs, $diffViews, $viewmodel, $diffState } = useLikeC4ProjectContext()

  const $vm = $viewmodel(viewId)

  const $checks = useMemo(() =>
  {
    const computedValue = computed(
      [$diffViews, $vm],
      (diffViews, vm) => ({
        existsInDiff: !!diffViews?.[viewId],
        existsInModel: !!vm,
      }),
    )
    computedValue.eq = shallowEqual
    return computedValue
  }, [viewId, $diffViews, $vm])

  const diffs = useStore($diffs)
  const { existsInDiff, existsInModel } = useStore($checks)
  const { diffId, mode } = useStore($diffState)
  const navigate = useNavigate()

  const existsOnlyInDiff = existsInDiff && !existsInModel

  const chooseDiff = (next: string | null) => {
    selectDiff(next ? DiffId(next) : null)
    void navigate({
      to: './',
      replace: true,
      search: (prev) => ({ ...prev, diff: next ?? undefined }),
    })
  }

  return (
    <Paper shadow="md" p="xs" withBorder pos="absolute" top={56} right={12} w={280} style={{ zIndex: 20 }}>
      <Stack gap="xs">
        <Select
          size="xs"
          aria-label="Model state"
          data={[
            { value: NoDiff, label: 'As-is (no diff)' },
            ...diffs.map(d => ({ value: d.id, label: d.title ?? d.id })),
          ]}
          value={diffId ?? NoDiff}
          allowDeselect={false}
          onChange={value => chooseDiff(value && value !== NoDiff ? value : null)}
        />
        {diffId && (
          <>
            <SegmentedControl
              size="xs"
              fullWidth
              value={mode}
              onChange={selectCompareMode}
              data={compareModes}
            />
            {mode === 'changes' && (
              <Group gap="sm">
                {legend.map(item => (
                  <Group key={item.label} gap={4} wrap="nowrap">
                    <Box w={12} h={12} style={{ border: `2px ${item.style} ${item.color}`, borderRadius: 3 }} />
                    <Text size="xs" c="dimmed">{item.label}</Text>
                  </Group>
                ))}
              </Group>
            )}
            <Text size="xs" c="dimmed">
              {viewStatus(existsOnlyInDiff, existsInDiff)}
            </Text>
          </>
        )}
      </Stack>
    </Paper>
  )
}
