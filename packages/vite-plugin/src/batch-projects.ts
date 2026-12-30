import type { ProjectId } from '@likec4/core/types'
import { loggable } from '@likec4/log'
import { funnel } from 'remeda'
import { logger } from './logger'

/**
 * Collects the projects that changed one after another, and passes them on together
 */
export function batchProjects(
  callback: (projects: ReadonlySet<ProjectId>) => Promise<void>,
): (project: ProjectId) => void {
  return funnel(
    (accumulator: Set<ProjectId>) => {
      callback(accumulator).catch((error) => {
        logger.error(loggable(error))
      })
    },
    {
      reducer: (accumulator, project: ProjectId) => {
        accumulator ??= new Set<ProjectId>()
        accumulator.add(project)
        return accumulator
      },
      triggerAt: 'end',
      minQuietPeriodMs: 50,
      maxBurstDurationMs: 300,
    },
  ).call
}
