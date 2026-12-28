import type { Fqn } from '@likec4/core'
import { invariant } from '@likec4/core'
import { describe } from 'vitest'
import { CodeAction, CodeActionTriggerKind } from 'vscode-languageserver-protocol'
import { TextDocument } from 'vscode-languageserver-textdocument'
import { type TestServices, test as it } from '../test'

describe('CodeActionProvider', () => {
  const source = `
specification {
  element component
}
model {
  component c1 {
    description 'Hello world'
  }
}
`

  async function actionsAt(
    { services, parse }: TestServices,
    needle: string,
    triggerKind: CodeActionTriggerKind = CodeActionTriggerKind.Invoked,
  ) {
    const doc = await parse(source)
    const position = doc.textDocument.positionAt(source.indexOf(needle) + 1)
    const actions = await services.lsp.CodeActionProvider!.getCodeActions(doc, {
      textDocument: { uri: doc.textDocument.uri },
      range: { start: position, end: position },
      context: { diagnostics: [], triggerKind },
    })
    return { actions, doc }
  }

  it('offers "Convert to Markdown" on a plain string', async ({ expect, t }) => {
    const { actions, doc } = await actionsAt(t, 'Hello')
    expect(actions).toHaveLength(1)
    const action = actions![0] as any
    expect(action.title).toBe('Convert to Markdown')
    const [edit] = action.edit.changes[doc.textDocument.uri]
    expect(edit.newText).toBe(`'''\n      Hello world\n    '''`)
  })

  it.for(
    [
      ['backslashes', String.raw`'Logs in C:\\temp\\new, ids match \\d+'`],
      ['a trailing backslash', String.raw`'Logs in C:\\'`],
      ['three single quotes', String.raw`'Quoted with \'\'\' here'`],
      ['three double quotes', String.raw`"Quoted with \"\"\" here"`],
      ['single quotes', String.raw`'It\'s "quoted"'`],
      ['an escaped line break', String.raw`'First\nSecond'`],
    ] as const,
  )('keeps the text when converting a string with %s to Markdown', async ([, description], { expect, t }) => {
    const source = `
      specification {
        element component
      }
      model {
        component c1 {
          description ${description}
        }
      }
    `
    const { document, errors } = await t.validate(source)
    expect(errors).toEqual([])
    const original = (await t.buildModel()).elements['c1' as Fqn]?.description
    invariant(original && 'txt' in original)

    const { textDocument } = document
    const position = textDocument.positionAt(textDocument.getText().indexOf(description) + 1)
    const actions = await t.services.lsp.CodeActionProvider!.getCodeActions(document, {
      textDocument: { uri: textDocument.uri },
      range: { start: position, end: position },
      context: { diagnostics: [], triggerKind: CodeActionTriggerKind.Invoked },
    })
    const action = actions?.[0]
    invariant(CodeAction.is(action) && action.edit?.changes)
    const converted = TextDocument.applyEdits(textDocument, action.edit.changes[textDocument.uri]!)

    await t.resetState()
    expect((await t.validate(converted)).errors).toEqual([])
    expect((await t.buildModel()).elements['c1' as Fqn]?.description).toEqual({ md: original.txt })
  })

  it('offers nothing on a top-level keyword', async ({ expect, t }) => {
    const { actions } = await actionsAt(t, 'specification')
    expect(actions ?? []).toHaveLength(0)
  })

  it('offers safe delete on an element', async ({ expect, t }) => {
    const { actions } = await actionsAt(t, 'c1')
    expect(actions?.map(action => action.title)).toEqual(['Safe delete \'c1\''])
  })

  it('offers nothing when triggered automatically', async ({ expect, t }) => {
    const { actions } = await actionsAt(t, 'Hello', CodeActionTriggerKind.Automatic)
    expect(actions).toBeUndefined()
  })
})
