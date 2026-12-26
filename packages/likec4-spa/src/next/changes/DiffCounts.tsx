import type { DiffStatusCounts } from '@likec4/core/types'
import { styled } from '@likec4/styles/jsx'

const counters = [
  { status: 'added', sign: '+', color: 'status.success.light.text' },
  { status: 'removed', sign: '−', color: 'status.danger.light.text' },
  { status: 'modified', sign: '~', color: 'status.warning.light.text' },
] as const

/**
 * How many elements and relationships of a view the diff adds, removes and modifies
 */
export function DiffCounts({ nodes, edges }: { nodes: DiffStatusCounts; edges: DiffStatusCounts }) {
  return (
    <styled.span display="inline-flex" flex="none" gap="1.5" textStyle="caption" fontVariantNumeric="tabular-nums">
      {counters.map(({ status, sign, color }) => {
        const count = nodes[status] + edges[status]
        return count > 0 && (
          <styled.span key={status} color={color} title={`${count} ${status}`}>
            <span aria-hidden>{sign}{count}</span>
            <styled.span srOnly>{count} {status}</styled.span>
          </styled.span>
        )
      })}
    </styled.span>
  )
}
