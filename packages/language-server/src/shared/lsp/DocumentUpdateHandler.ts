import type { NonEmptyArray } from '@likec4/core'
import type { TextDocument } from 'vscode-languageserver-textdocument'
import type { LikeC4SharedServices } from '../../module'
import type { DocOrUri } from '../../workspace'
import { DefaultDocumentUpdateHandler } from 'langium/lsp'
import { basename, extname } from 'pathe'
import { hasAtLeast } from 'remeda'
import { withTrailingSlash } from 'ufo'
import {
  type DidChangeWatchedFilesParams,
  type FileEvent,
  type FileSystemWatcher,
  type TextDocumentChangeEvent,
  Disposable,
} from 'vscode-languageserver'
import { URI } from 'vscode-uri'
import { hasLikeC4Ext, insideNodeModulesOrRepo } from '../../filesystem/utils'
import { LikeC4LanguageMetaData } from '../../generated/module'
import { logger } from '../../logger'
import { isMarkdownViewFile } from '../../markdown-views'
import { markdownViewsOf } from '../../md-views'

export class LikeC4DocumentUpdateHandler extends DefaultDocumentUpdateHandler {
  #logger = logger.getChild('document-updater')

  constructor(protected services: LikeC4SharedServices) {
    super(services)
  }

  /**
   * Added to describe the flow explicitly
   * - IDE/Other editors call this method when they detect file changes
   * - Then {@link fireDocumentUpdate} is called (and we handle ONLY LikeC4 files)
   */
  override didChangeContent(change: TextDocumentChangeEvent<TextDocument>): void {
    if (this.#logger.isEnabledFor('trace')) {
      this.#logger.trace`didChangeContent ${change.document.uri}`
    }
    // Only handle LikeC4 files
    if (change.document.languageId === LikeC4LanguageMetaData.languageId) {
      if (this.isNotExcluded(change.document)) {
        super.didChangeContent(change)
      }
      return
    }
    // Markdown views (`*.c4.md`), opened with any language id (e.g. `markdown`):
    // the text of the editor is the source of truth while the document is open
    if (isMarkdownViewFile(URI.parse(change.document.uri).path) && this.isNotExcluded(change.document)) {
      markdownViewsOf(this.services)?.upsert(change.document.uri, change.document.getText())
    }
  }

  /**
   * When a Markdown view (`*.c4.md`) is closed, the file system becomes the source of truth again
   * (unsaved changes are discarded)
   */
  didCloseDocument(change: TextDocumentChangeEvent<TextDocument>): void {
    const uri = URI.parse(change.document.uri)
    if (!isMarkdownViewFile(uri.path)) {
      return
    }
    const markdownViews = markdownViewsOf(this.services)
    if (markdownViews?.has(uri)) {
      void markdownViews.reloadFromFileSystem(uri).catch(error => {
        this.#logger.warn(`Failed to reload ${uri.toString()}`, { error })
      })
    }
  }

  /**
   * Added to describe the flow explicitly
   * - Chokidar/IDE/Other watchers call this method when they detect file changes
   * - First it triggers {@link onWatchedFilesChangeEmitter} (THATS WHAT WE NEED - we have watchers with filters {@link onWatchedFilesChangeBy})
   * - Then {@link fireDocumentUpdate} is called (and we handle ONLY LikeC4 files)
   */
  override didChangeWatchedFiles(params: DidChangeWatchedFilesParams): void {
    if (this.#logger.isEnabledFor('trace')) {
      this.#logger.trace`didChangeWatchedFiles`
      params.changes.forEach(c => {
        this.#logger.trace`  - ${c.uri}`
      })
    }
    super.didChangeWatchedFiles(params)
  }

  /**
   * Force watching all file changes in the workspace (do not depend on langium updates)
   * Otherwise we miss changes from snapshots, project configs, etc.
   */
  protected override getWatchers(): FileSystemWatcher[] {
    return [{
      globPattern: '**/*',
    }]
  }

  protected override fireDocumentUpdate(changed: URI[], deleted: URI[]): void {
    this.fireMarkdownViewsUpdate(changed, deleted)
    const isLikeC4File = (uri: URI) => hasLikeC4Ext(basename(uri.path)) && this.isNotExcluded(uri)
    // Track only LikeC4 files and directories (when a directory is deleted or moved,
    // the client sends a single event for the directory, not for each file inside)
    const changedLikeC4 = changed.filter(isLikeC4File)
    const deletedLikeC4 = deleted.filter(uri => isLikeC4File(uri) || this.hasDocumentsIn(uri))
    const maybeDirectories = changed.filter(uri =>
      extname(uri.path) === '' && !insideNodeModulesOrRepo(uri.path) && this.isNotExcluded(uri)
    )
    if (maybeDirectories.length === 0) {
      if (changedLikeC4.length || deletedLikeC4.length) {
        super.fireDocumentUpdate(changedLikeC4, deletedLikeC4)
      }
      return
    }
    void this.filterDirectories(maybeDirectories).then(directories => {
      if (changedLikeC4.length || deletedLikeC4.length || directories.length) {
        super.fireDocumentUpdate([...changedLikeC4, ...directories], deletedLikeC4)
      }
    })
  }

  /**
   * Routes changes of Markdown views (`*.c4.md`) to {@link LikeC4MarkdownViews}
   * (these are not Langium documents, Langium has no services for them)
   */
  protected fireMarkdownViewsUpdate(changed: URI[], deleted: URI[]): void {
    const markdownViews = markdownViewsOf(this.services)
    if (!markdownViews) {
      return
    }
    const isMarkdownView = (uri: URI) => isMarkdownViewFile(uri.path) && this.isNotExcluded(uri)
    // Open documents are updated by `didChangeContent`
    const isOpen = (uri: URI) => !!this.services.workspace.TextDocuments?.get(uri.toString())
    const changedMarkdown = changed.filter(uri => isMarkdownView(uri) && !isOpen(uri))
    // Deleted files, or folders with markdown views (removes the documents inside)
    const deletedMarkdown = deleted.filter(uri => !insideNodeModulesOrRepo(uri.path))
    if (deletedMarkdown.length > 0) {
      markdownViews.remove(deletedMarkdown)
    }
    if (changedMarkdown.length > 0) {
      void markdownViews.load(changedMarkdown).catch(error => {
        this.#logger.warn('Failed to load markdown views', { error })
      })
    }
    const maybeDirectories = changed.filter(uri =>
      extname(uri.path) === '' && !insideNodeModulesOrRepo(uri.path) && this.isNotExcluded(uri)
    )
    if (maybeDirectories.length > 0) {
      void this.filterDirectories(maybeDirectories)
        .then(directories => Promise.all(directories.map(dir => markdownViews.loadFolder(dir))))
        .catch(error => {
          this.#logger.warn('Failed to load markdown views from folders', { error })
        })
    }
  }

  /**
   * Returns true if there are documents inside the given folder
   */
  protected hasDocumentsIn(folder: URI): boolean {
    const prefix = withTrailingSlash(folder.toString())
    return this.services.workspace.LangiumDocuments.all.some(doc => doc.uri.toString().startsWith(prefix))
  }

  protected async filterDirectories(uris: URI[]): Promise<URI[]> {
    const fs = this.services.workspace.FileSystemProvider
    const stats = await Promise.all(uris.map(uri => fs.stat(uri).catch(() => null)))
    return uris.filter((_, i) => stats[i]?.isDirectory === true)
  }

  /**
   * Subscribe to watched file changes that match the given filter.
   * Returns a disposable to unsubscribe.
   */
  onWatchedFilesChangeBy(
    filter: (uri: FileEvent) => boolean,
    listener: (changes: NonEmptyArray<FileEvent>) => void,
  ): Disposable {
    const isNotExcluded = (change: FileEvent) => this.isNotExcluded(change.uri)
    return this.onWatchedFilesChangeEmitter.event(({ changes }) => {
      const filtered = changes.filter(filter).filter(isNotExcluded)
      if (hasAtLeast(filtered, 1)) {
        listener(filtered)
      }
    })
  }

  protected isNotExcluded(uri: DocOrUri): boolean {
    return !this.services.workspace.ProjectsManager.isExcludedByWorkspace(uri)
  }
}
