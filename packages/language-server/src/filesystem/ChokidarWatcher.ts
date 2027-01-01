import type { FSWatcher } from 'chokidar'
import type { Stats } from 'node:fs'
import type { LikeC4SharedServices } from '../module'
import type { FileSystemWatcher, FileSystemWatcherModuleContext } from './types'
import { basename } from 'node:path'
import { isLikeC4Config } from '@likec4/config/node'
import chokidar from 'chokidar'
import { URI } from 'langium'
import { extname } from 'pathe'
import { funnel } from 'remeda'
import { type FileEvent, FileChangeType } from 'vscode-languageserver-protocol'
import { logger as mainLogger } from '../logger'
import { AutoDispose } from '../utils'
import { isManualLayoutFile } from './LikeC4ManualLayouts'
import { hasLikeC4Ext, insideNodeModulesOrRepo } from './utils'

const logger = mainLogger.getChild('chokidar')

export const WithChokidarWatcher: FileSystemWatcherModuleContext = {
  fileSystemWatcher: (services: LikeC4SharedServices) => new ChokidarFileSystemWatcher(services),
}

/**
 * How long chokidar holds `unlink`: if the file is added again within this time, it reports `change`
 * (some editors save a file by deleting and creating it)
 */
const ATOMIC_WRITE_MS = 60

const isAnyLikeC4File = (path: string) => {
  const filename = basename(path)
  return hasLikeC4Ext(filename) || isLikeC4Config(filename) || isManualLayoutFile(filename)
}

/**
 * File system watcher based on chokidar (used when there is no LSP client to watch files)
 */
export class ChokidarFileSystemWatcher extends AutoDispose implements FileSystemWatcher {

  private watcher?: FSWatcher | undefined

  /**
   * Batches file changes (like LSP clients do) and passes them to the DocumentUpdateHandler,
   * the single entry point for file changes (same as in LSP mode)
   */
  private notifyChanges = funnel(
    (changes: Set<FileEvent>) => {
      logger.trace`notifyChanges: ${changes.size} changes`
      this.services.lsp.DocumentUpdateHandler.didChangeWatchedFiles({
        changes: [...changes],
      })
    },
    {
      // Longer than ATOMIC_WRITE_MS, so that both events of a renamed file (`add` and the delayed `unlink`)
      // are in the same batch
      minQuietPeriodMs: 80,
      maxBurstDurationMs: 200,
      triggerAt: 'end',
      reducer(accumulator: Set<FileEvent> | undefined, change: FileEvent) {
        accumulator ??= new Set()
        accumulator.add(change)
        return accumulator
      },
    },
  )

  constructor(protected services: LikeC4SharedServices) {
    super(services)
    logger.trace`ChokidarFileSystemWatcher created`

    this.onDispose(() => {
      this.notifyChanges.cancel()
    })
  }

  watch(folder: string): void {
    if (this.watcher) {
      logger.debug`add watching folder: ${folder}`
      this.watcher.add(folder)
      return
    }
    const watcher = this.watcher = this.createWatcher(folder)
    this.onDispose(async () => {
      this.watcher = undefined
      try {
        await watcher.close()
      } catch {
        // Ignore errors during close
      }
    })
  }

  /**
   * The LikeC4 files, and markdown files: any of them may be referenced by a `descriptionFile`
   * (`LikeC4DescriptionFiles` picks the changes of the referenced ones).
   */
  private isWatchedFile(path: string): boolean {
    return isAnyLikeC4File(path) || extname(path) === '.md'
  }

  private createWatcher(folder: string): FSWatcher {
    logger.debug`create watcher for folder: ${folder}`

    let watcher = chokidar.watch(folder, {
      ignored: [
        path => insideNodeModulesOrRepo(path),
        // Filter out non-LikeC4 files early to avoid unnecessary processing
        (path, stats) => !!stats && stats.isFile() && !this.isWatchedFile(path),
        // Honor the project's `exclude` so the watcher skips excluded subtrees.
        path => this.services.workspace.ProjectsManager.isExcluded(URI.file(path)),
      ],
      followSymlinks: true,
      ignoreInitial: true,
      atomic: ATOMIC_WRITE_MS,
    })

    const notify = (type: FileChangeType) => (path: string, stats?: Stats) => {
      this.notifyChanges.call({ uri: URI.file(path).toString(), type })
    }

    watcher.on('add', notify(FileChangeType.Created))
      .on('change', notify(FileChangeType.Changed))
      .on('unlink', notify(FileChangeType.Deleted))
    // TODO: not yet handled in DocumentUpdateHandler
    // .on('unlinkDir', path => {
    //   this.notifyChanges.call({ uri: URI.file(path).toString(), type: FileChangeType.Deleted })
    // })

    return watcher
  }
}
