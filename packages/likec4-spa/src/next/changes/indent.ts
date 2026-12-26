import { token } from '@likec4/styles/tokens'

/**
 * The inline padding of a row under its container, as deep as the dock has the room for
 */
export const indentOf = (depth: number): string => `calc(${token.var('spacing.2')} + ${Math.min(depth, 5)} * 10px)`
