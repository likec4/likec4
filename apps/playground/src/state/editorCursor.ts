import { shallowEqual } from 'fast-equals'
import { atom } from 'nanostores'

/**
 * Where the caret of the editor is, 1-based: the editor sets it, the footer of the editor shows it
 */
export const $editorCursor = atom<{ readonly line: number; readonly column: number } | null>(null)
$editorCursor.eq = shallowEqual
