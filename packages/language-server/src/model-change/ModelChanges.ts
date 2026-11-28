import type { ParsedLikeC4LangiumDocument } from '../ast'
import type { MarkdownViewSource } from '../md-views'
import type { LikeC4ModelLocator, ViewLocateResult } from '../model'
import type { LikeC4Services } from '../module'
import type { ChangeView } from '../protocol'
import { type ProjectId, type ViewChange, invariant, nonexhaustive } from '@likec4/core'
import { loggable, wrapError } from '@likec4/log'
import { TextDocument } from 'langium'
import { Range, TextEdit } from 'vscode-languageserver-types'
import { logger as mainLogger } from '../logger'
import { changeElementStyle } from './changeElementStyle'
import { changeViewLayout } from './changeViewLayout'
import { changeViewRouting } from './changeViewRouting'
import { changePropertyHandler, preparePayload } from './viewChange'

const logger = mainLogger.getChild('model-changes')

export class LikeC4ModelChanges {
  private locator: LikeC4ModelLocator

  constructor(private services: LikeC4Services) {
    this.locator = services.likec4.ModelLocator
  }

  public async applyChange(changeView: ChangeView.Params): Promise<ChangeView.Res> {
    let { viewId, projectId: _projectId, change } = changeView

    const rejected = this.rejectMarkdownView(changeView)
    if (rejected) {
      return rejected
    }

    if (change.op === 'change-property') {
      const payload = preparePayload(changeView, this.services)
      const res = changePropertyHandler(payload)
      if (!res) {
        return {
          success: false,
          error: 'No changes to apply',
        }
      }
      const edits = Array.isArray(res) ? res : [res]
      const applyResult = await this.applyTextEdits(payload.doc, edits)
      if (!applyResult) {
        return {
          success: false,
          error: 'Failed to apply text edits',
        }
      }
      return {
        success: true,
        location: null,
      }
    }

    const workspace = this.services.shared.workspace

    try {
      const project = workspace.ProjectsManager.ensureProject(_projectId as ProjectId)
      logger.debug`Applying model change ${change.op} to view ${viewId} in project ${project.id}`
      const lookup = this.locator.locateViewAst(viewId, project.id)
      if (
        !lookup
        && (change.op === 'save-view-snapshot' || change.op === 'reset-manual-layout')
      ) {
        const model = await this.services.likec4.ModelBuilder.computeModel(project.id)
        if (!model.findView(viewId)) {
          throw new Error(`View ${viewId} not found in project ${project.id}`)
        }
      }

      if (change.op === 'save-view-snapshot') {
        invariant(
          viewId === change.layout.id,
          'View ID does not match, expected ' + viewId + ', got ' + change.layout.id,
        )
        const location = await workspace.ManualLayouts.write(project, change.layout)
        return {
          success: true,
          location,
        }
      }

      if (change.op === 'reset-manual-layout') {
        const location = await workspace.ManualLayouts.remove(project, viewId)
        return {
          success: true,
          location,
        }
      }

      if (!lookup) {
        throw new Error(`View ${viewId} not found in project ${project.id}`)
      }
      const textDocument = {
        uri: lookup.doc.textDocument.uri,
        version: lookup.doc.textDocument.version,
      }

      // Convert the view change to text edits
      const { edits, modifiedRange } = this.convertToTextEdit({
        lookup,
        change,
      })
      if (!edits.length) {
        return {
          success: false,
          error: 'No changes to apply',
        }
      }
      // Apply the text edits to the document
      const applyResult = await this.applyTextEdits(lookup.doc, edits)
      if (!applyResult) {
        return {
          success: false,
          error: `Failed to apply changes`,
        }
      }

      return {
        success: true,
        location: {
          uri: textDocument.uri,
          range: modifiedRange,
        },
      }
    } catch (err) {
      const error = loggable(
        wrapError(
          err,
          `Failed to apply change ${changeView.change.op} ${changeView.viewId}`,
        ),
      )
      logger.warn(error)
      return {
        success: false,
        error,
      }
    }
  }

  /**
   * Markdown views (`*.c4.md`) are read-only: changes of the sources are rejected.
   * Manual layout snapshots are kept outside the sources (keyed by view id), they are allowed.
   */
  protected rejectMarkdownView({ viewId, projectId, change }: ChangeView.Params): ChangeView.Res | null {
    if (change.op === 'save-view-snapshot' || change.op === 'reset-manual-layout') {
      return null
    }
    let markdown: MarkdownViewSource | null
    try {
      markdown = this.locator.locateMarkdownView(viewId, projectId as ProjectId | undefined)
    } catch (err) {
      // Unknown project etc., reported by the regular flow
      logger.debug(loggable(err))
      return null
    }
    if (!markdown) {
      return null
    }
    logger.debug`Rejected change ${change.op} of markdown view ${viewId}`
    return {
      success: false,
      error: `View ${viewId} is defined in a Markdown file (${markdown.uri.path}): `
        + `${change.op} is not supported for Markdown views, edit the file instead`,
    }
  }

  protected convertToTextEdit({ lookup, change }: {
    lookup: ViewLocateResult
    change: Exclude<ViewChange, ViewChange.SaveViewSnapshot | ViewChange.ResetManualLayout | ViewChange.ChangeProperty>
  }): {
    modifiedRange: Range
    edits: TextEdit[]
  } {
    switch (change.op) {
      case 'change-element-style': {
        return changeElementStyle(this.services, {
          ...lookup,
          targets: change.targets,
          style: change.style,
        })
      }
      case 'change-autolayout': {
        const edit = changeViewLayout(this.services, {
          ...lookup,
          layout: change.layout,
        })
        return {
          modifiedRange: edit.range,
          edits: [edit],
        }
      }
      case 'change-routing': {
        const edit = changeViewRouting(this.services, {
          ...lookup,
          routing: change.routing,
        })
        return {
          modifiedRange: edit.range,
          edits: [edit],
        }
      }
      default:
        nonexhaustive(change)
    }
  }

  protected async applyTextEdits(doc: ParsedLikeC4LangiumDocument, edits: TextEdit[]): Promise<boolean> {
    const lsp = this.services.shared.lsp.Connection
    const workspace = this.services.shared.workspace
    if (!lsp) {
      // fallback to direct text document edit if LSP connection is not available (e.g. wdhen running in MCP/CLI)
      let text = TextDocument.applyEdits(doc.textDocument, edits)
      await workspace.FileSystemProvider.writeFile(doc.uri, text)

      await workspace.DocumentBuilder.update([doc.uri], [])

      // const formatEdits = await this.services.lsp.Formatter.formatDocument(doc, {
      //   options: {
      //     insertSpaces: true,
      //     tabSize: 2,
      //   },
      //   textDocument: {
      //     uri: doc.textDocument.uri,
      //   },
      // })

      // if (formatEdits.length > 0) {
      //   text = TextDocument.applyEdits(doc.textDocument, formatEdits)
      //   TextDocument.update(doc.textDocument, [{ text }], doc.textDocument.version + 1)
      // }

      // try {
      //   await workspace.FileSystemProvider.writeFile(doc.uri, text)
      // } catch (err) {
      //   logger.warn(err)
      // }
      return true
    }
    const applyResult = await lsp.workspace.applyEdit({
      label: `LikeC4 - change view`,
      edit: {
        changes: {
          [doc.textDocument.uri]: edits,
        },
      },
    })
    if (!applyResult.applied) {
      logger.warn`Failed to apply text edits to document ${doc.textDocument.uri}: ${applyResult.failureReason}`
      lsp.window.showErrorMessage(`Failed to apply changes: ${applyResult.failureReason}`)
      return false
    }
    await workspace.DocumentBuilder.update([doc.uri], [])
    return applyResult.applied
  }
}
