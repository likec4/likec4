import {
  type ColorLiteral,
  type DiagramEdge,
  type DiagramNode,
  type ElementColorValues,
  type LayoutedView,
  type RelationshipColorValues,
  isGroupElementKind,
} from '@likec4/core/types'
import { memo, useId } from 'react'
import { partition, unique } from 'remeda'
import { useLikeC4Styles } from './hooks/useLikeC4Styles'

/** Room around the diagram, in its own units */
const PAD = 16
/** The size of the titles on the nodes, in diagram units, as the diagram draws them */
const TITLE_SIZE = 19
type LikeC4ViewThumbnailProps = {
  view: LayoutedView
  className?: string
}
/**
 * The view drawn as a plain SVG from its layout: shapes, compounds, edges and titles,
 * no React Flow, no interaction. Rough, but it costs nothing to draw.
 */
export const LikeC4ViewThumbnail = memo<LikeC4ViewThumbnailProps>(function LikeC4ViewThumbnail({ view, className }) {
  const styles = useLikeC4Styles()
  const markerPrefix = useId().replace(/:/g, '')
  const { x, y, width, height } = view.bounds
  // compounds under their children, outer ones first
  const nodes = view.nodes.toSorted((a, b) => a.level - b.level)
  const [compounds, leaves] = partition(nodes, n => n.children.length > 0 || isGroupElementKind(n))
  const lineColors = unique(view.edges.map(e => styles.colors(e.color).relationships.line))
  const markerId = (line: ColorLiteral) => `${markerPrefix}-${lineColors.indexOf(line)}`

  return (
    <svg
      viewBox={`${x - PAD} ${y - PAD} ${width + 2 * PAD} ${height + 2 * PAD}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      height="100%"
      fontFamily="var(--likec4-app-font, system-ui, sans-serif)"
      aria-hidden="true"
      className={className}
    >
      <defs>
        {lineColors.map(line => (
          <marker
            key={line}
            id={markerId(line)}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={line} />
          </marker>
        ))}
      </defs>
      {compounds.map(node => {
        const colors = styles.colors(node.color).elements
        let compoundColors = styles.colorsForCompounds(colors)[node.level] ?? colors
        return (
          <Compound
            key={node.id}
            node={node}
            colors={compoundColors}
          />
        )
      })}
      {view.edges.map(edge => (
        <Edge key={edge.id} edge={edge} colors={styles.colors(edge.color).relationships} markerId={markerId} />
      ))}
      {leaves.map(node => <Leaf key={node.id} node={node} colors={styles.colors(node.color).elements} />)}
    </svg>
  )
})

function Compound({ node, colors }: { node: DiagramNode; colors: ElementColorValues }) {
  const opacity = Math.min(1, Math.max(0, (node.style.opacity ?? 15) / 100))
  const border = node.style.border ?? 'dashed'
  return (
    <g>
      <rect
        x={node.x}
        y={node.y}
        width={node.width}
        height={node.height}
        rx={8}
        fill={colors.fill}
        fillOpacity={opacity}
        stroke={border === 'none' ? 'none' : colors.stroke}
        strokeWidth={2}
        {...border !== 'solid' && border !== 'none' && { strokeDasharray: '8 6' }}
      />
      <text x={node.x + 14} y={node.y + 26} fontSize={15} fontWeight={600} fill={colors.stroke}>
        {clip(node.title, 15, node.width - 28)}
      </text>
    </g>
  )
}

function Leaf({ node, colors }: { node: DiagramNode; colors: ElementColorValues }) {
  return (
    <g>
      <Shape node={node} fill={colors.fill} stroke={colors.stroke} />
      <text
        x={node.x + node.width / 2}
        y={node.y + node.height / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={TITLE_SIZE}
        fontWeight={500}
        fill={colors.hiContrast}
      >
        {clip(node.title, TITLE_SIZE, node.width - 32)}
      </text>
    </g>
  )
}

function Shape({ node, fill, stroke }: { node: DiagramNode; fill: string; stroke: string }) {
  const { x, y, width: w, height: h } = node
  switch (node.shape) {
    case 'storage':
    case 'cylinder': {
      const ry = Math.min(18, h / 6)
      return (
        <>
          <path
            d={`M${x},${y + ry} a${w / 2},${ry} 0 0,1 ${w},0 v${h - 2 * ry} a${w / 2},${ry} 0 0,1 ${-w},0 z`}
            fill={fill}
            stroke={stroke} />
          <path d={`M${x},${y + ry} a${w / 2},${ry} 0 0,0 ${w},0`} fill="none" stroke={stroke} />
        </>
      )
    }
    case 'queue': {
      const rx = Math.min(18, w / 6)
      return (
        <path
          d={`M${x + rx},${y} h${w - 2 * rx} a${rx},${h / 2} 0 0,1 0,${h} h${-(w - 2 * rx)} a${rx},${
            h / 2
          } 0 0,1 0,${-h} z`}
          fill={fill}
          stroke={stroke} />
      )
    }
    default:
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={node.shape === 'person' ? 16 : 6}
          fill={fill}
          stroke={stroke} />
      )
  }
}

function Edge(
  { edge, colors, markerId }: {
    edge: DiagramEdge
    colors: RelationshipColorValues
    markerId: (line: ColorLiteral) => string
  },
) {
  const marker = `url(#${markerId(colors.line)})`
  return (
    <path
      d={bezierPath(edge.points)}
      fill="none"
      stroke={colors.line}
      strokeWidth={2}
      {...edge.line === 'dotted' && { strokeDasharray: '2 4' }}
      {...edge.line === 'dashed' && { strokeDasharray: '8 6' }}
      {...edge.head !== 'none' && { markerEnd: marker }}
      {...edge.tail && edge.tail !== 'none' && { markerStart: marker }}
    />
  )
}

/** The bezier points of a layout: a start, then the control points and the end of each curve */
function bezierPath(points: ReadonlyArray<readonly [number, number]>): string {
  const [first, ...rest] = points
  if (!first) {
    return ''
  }
  let d = `M${first[0]},${first[1]}`
  let i = 0
  for (; i + 2 < rest.length; i += 3) {
    const [c1, c2, p] = [rest[i]!, rest[i + 1]!, rest[i + 2]!]
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p[0]},${p[1]}`
  }
  for (; i < rest.length; i++) {
    d += ` L${rest[i]![0]},${rest[i]![1]}`
  }
  return d
}

/** The text cut to what fits in a width, by an average glyph width: no measuring */
function clip(text: string, fontSize: number, width: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  const max = Math.max(3, Math.floor(width / (fontSize * 0.56)))
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}
