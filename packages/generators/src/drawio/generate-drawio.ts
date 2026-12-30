import type { BBox } from '@likec4/core'
import type {
  aux,
  DiagramNode,
  MarkdownOrString,
  NodeId,
  ProcessedView,
  RelationshipColorValues,
  TextSize,
  ThemeColorValues,
} from '@likec4/core/types'
import type { DrawioRoundtripData } from './parse-drawio'
import { LikeC4Styles } from '@likec4/core'
import { isOrthoSpline, splineToPolyline } from '@likec4/core/geometry'
import { flattenMarkdownOrString } from '@likec4/core/types'
import { type MarkdownRefTitleResolver, resolveMarkdownRefs } from '@likec4/core/utils'
import * as pako from 'pako'
import { isEmptyish, isNullish as isNil } from 'remeda'
import {
  CONTAINER_TITLE_CELL_ID_START,
  CONTAINER_TITLE_CHAR_WIDTH_PX,
  CONTAINER_TITLE_COLOR,
  CONTAINER_TITLE_HEIGHT_PX,
  CONTAINER_TITLE_INSET_X,
  CONTAINER_TITLE_INSET_Y,
  CONTAINER_TITLE_MAX_WIDTH_PX,
  CONTAINER_TITLE_MIN_WIDTH_PX,
  DEFAULT_CANVAS_HEIGHT,
  DEFAULT_CANVAS_WIDTH,
  DEFAULT_CONTAINER_OPACITY,
  DEFAULT_NODE_FILL_HEX,
  DEFAULT_NODE_FONT_HEX,
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_STROKE_HEX,
  DEFAULT_NODE_WIDTH,
  DRAWIO_DIAGRAM_ID_PREFIX,
  DRAWIO_PAGE_LINK_PREFIX,
  LIKEC4_FONT_FAMILY,
  MXGRAPH_DEFAULT_DX,
  MXGRAPH_DEFAULT_DY,
  MXGRAPH_PAGE_HEIGHT,
  MXGRAPH_PAGE_WIDTH,
  NODES_SPREAD_GAP,
} from './constants'
import { parseDrawioRoundtripComments } from './parse-drawio'
import { escapeXml } from './xml-utils'

/**
 * DrawIO diagram generator.
 *
 * Design system alignment: colors, spacing, and font sizes are taken from the
 * viewmodel's styles (LikeC4Styles / theme). Container padding uses
 * theme.spacing (xl, xl+md for vertical). Container title uses groupColors.stroke
 * and theme.textSizes.xs. Element and edge colors use getElementColors /
 * getEdgeLabelColors from the theme. The only value not from core theme is the
 * Font family matches LikeC4 app (--likec4-app-font / --likec4-app-font-default:
 * 'IBM Plex Sans Variable', ui-sans-serif, system-ui, sans-serif).
 */

/**
 * DrawIO expects diagram content as base64(deflateRaw(encodeURIComponent(xml))).
 * @internal
 */
function compressDrawioDiagramXml(xml: string): string {
  const encoded = encodeURIComponent(xml)
  const bytes = new TextEncoder().encode(encoded)
  const compressed = pako.deflateRaw(bytes)
  return uint8ArrayToBase64(compressed)
}

/** Encode bytes to base64 (Node Buffer or btoa for browser). */
function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64')
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

type View = ProcessedView<aux.Unknown>
type Node = View['nodes'][number]
type Edge = View['edges'][number]

/** Node plus optional DSL fields (DSL allows more than base type). Single cast in accessors. Consider type predicate or satisfies Partial<Node> to catch upstream field renames. */
type ExtendedNode = Node & {
  notes?: MarkdownOrString
  summary?: MarkdownOrString
  tags?: readonly string[]
  navigateTo?: string | null
  icon?: string | null
  links?: readonly { url: string; title?: string }[]
  notation?: string
  customData?: Record<string, string>
  children?: NodeId[]
}

/** Minimal view model shape for generateDrawio / generateDrawioMulti (single source of truth for call sites). */
export type DrawioViewModelLike = {
  $view: ProcessedView<aux.Unknown>
  readonly $styles?: LikeC4Styles | null
  /**
   * Resolves titles of refs in Markdown (`[[fqn]]`, `[[view:id]]`), e.g. `LikeC4Model`.
   * Without it, refs are exported as their label or target.
   */
  readonly $model?: { readonly resolveMarkdownRef: MarkdownRefTitleResolver } | null
}

/** Optional node fields (DSL allows more than base type). Single place for type/cast — Clean Code. */
const nodeOptionalFields = {
  getNotes(node: Node): MarkdownOrString | undefined {
    return (node as ExtendedNode).notes
  },
  getSummary(node: Node): MarkdownOrString | undefined {
    return (node as ExtendedNode).summary
  },
  getTags(node: Node): readonly string[] | undefined {
    return (node as ExtendedNode).tags
  },
  getNavigateTo(node: Node): string | null | undefined {
    return (node as ExtendedNode).navigateTo
  },
  getIcon(node: Node): string | null | undefined {
    return (node as ExtendedNode).icon
  },
  getLinks(node: Node): readonly { url: string; title?: string }[] | undefined {
    return (node as ExtendedNode).links
  },
  getNotation(node: Node): string | undefined {
    return (node as ExtendedNode).notation
  },
  getCustomData(node: Node): Record<string, string> | undefined {
    return (node as ExtendedNode).customData
  },
  getChildren(node: Node): NodeId[] | undefined {
    return (node as ExtendedNode).children
  },
}

/** Optional edge fields. Single place for type/cast — Clean Code. */
const edgeOptionalFields = {
  getKind(edge: Edge): string | undefined {
    return (edge as Edge & { kind?: string }).kind
  },
  getNotation(edge: Edge): string | undefined {
    return (edge as Edge & { notation?: string }).notation
  },
  getLinks(edge: Edge): readonly { url: string; title?: string }[] | undefined {
    return (edge as Edge & { links?: readonly { url: string; title?: string }[] }).links
  },
  getMetadata(edge: Edge): Record<string, string | string[]> | undefined {
    return (edge as Edge & { metadata?: Record<string, string | string[]> }).metadata
  },
  getCustomData(edge: Edge): Record<string, string> | undefined {
    return (edge as Edge & { customData?: Record<string, string> }).customData
  },
}

/** Project styles or central default (LikeC4Styles.DEFAULT) when view has no $styles. */
function getEffectiveStyles(viewmodel: DrawioViewModelLike): LikeC4Styles {
  return viewmodel.$styles ?? LikeC4Styles.DEFAULT
}

/** Escape for use inside HTML (e.g. cell value with html=1). */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** Coerce to non-empty string for style/attribute use; empty string when null/undefined/empty or non-primitive. DRY for navTo, iconName, etc. */
function toNonEmptyString(value: unknown): string {
  if (value == null) return ''
  const t = typeof value
  if (t === 'string') {
    const s = value as string
    return s.trim() === '' ? '' : s
  }
  if (t === 'number') return String(value as number)
  if (t === 'boolean') return String(value as boolean)
  return ''
}

/** Container dashed style from border (KISS: single place for 3-way branch). */
function getContainerDashedStyle(isContainer: boolean, borderVal: string | undefined): string {
  if (isContainer && borderVal !== 'none') return 'dashed=1;'
  if (borderVal === 'dashed') return 'dashed=1;'
  return ''
}

/** Default stroke width for node from border and container. No stroke set ('') for leaf without border → Draw.io uses its default. */
function getDefaultStrokeWidth(borderVal: string | undefined, isContainer: boolean): string {
  if (borderVal === 'none') return '0'
  return isContainer ? '1' : borderVal ? '1' : ''
}

/** Apply stroke color override to base element colors (KISS: named function instead of IIFE). */
function applyStrokeColorOverride(
  base: ElementColors | undefined,
  override: string,
): ElementColors {
  return {
    fill: base?.fill ?? DEFAULT_NODE_FILL_HEX,
    stroke: override,
    font: base?.font ?? override,
  }
}

/** Theme color key valid for styles.theme.colors; falls back to primary/gray for elements/edges. */
function resolveThemeColor(
  styles: { theme: { colors: Record<string, unknown> } },
  color: string | undefined,
  fallback: 'primary' | 'gray',
): string {
  if (color && color in styles.theme.colors) return color
  return fallback
}

/** Get theme color values with fallback to DEFAULT on error (DRY + SRP for try/catch). */
function getThemeColorValues(
  viewmodel: DrawioViewModelLike,
  color: string | undefined,
  fallback: 'primary' | 'gray',
): ThemeColorValues {
  const styles = getEffectiveStyles(viewmodel)
  const themeColor = resolveThemeColor(styles, color ?? fallback, fallback)
  try {
    return styles.colors(themeColor) as ThemeColorValues
  } catch {
    return LikeC4Styles.DEFAULT.colors(fallback) as ThemeColorValues
  }
}

/**
 * Map LikeC4 element shape to draw.io cell style string.
 * Rounded corners: arcSize as percentage integer (e.g. 12) for subtly rounded corners in Draw.io.
 */
function drawioShape(shape: Node['shape']): string {
  const rectStyle = 'shape=rectangle;rounded=1;arcSize=12;'
  switch (shape) {
    case 'person':
      return 'shape=actor;'
    case 'rectangle':
    case 'browser':
    case 'mobile':
    case 'bucket':
    case 'agent':
      return rectStyle
    case 'cylinder':
    case 'queue':
    case 'storage':
      return 'shape=cylinder3;whiteSpace=wrap;boundedLbl=1;backgroundOutline=1;size=15;'
    case 'document':
      return 'shape=document;whiteSpace=wrap;html=1;boundedLbl=1;'
    case 'component':
      return 'shape=component;'
    default:
      return rectStyle
  }
}

type ElementColors = { fill: string; stroke: string; font: string }

/**
 * Resolve element fill, stroke and font colors from project styles or default theme.
 * Uses ElementColorValues (hiContrast for font when present).
 */
function getElementColors(
  viewmodel: DrawioViewModelLike,
  color: string,
): ElementColors | undefined {
  const values = getThemeColorValues(viewmodel, color, 'primary')
  const elementColors = values.elements
  return {
    fill: String(elementColors.fill ?? DEFAULT_NODE_FILL_HEX),
    stroke: String(elementColors.stroke ?? DEFAULT_NODE_STROKE_HEX),
    font: String(elementColors.hiContrast ?? elementColors.stroke ?? DEFAULT_NODE_FONT_HEX),
  }
}

/** Edge stroke (line) color from theme RelationshipColorValues.line. */
function getEdgeStrokeColor(viewmodel: DrawioViewModelLike, color: string | undefined): string {
  const values = getThemeColorValues(viewmodel, color ?? 'gray', 'gray')
  return String(values.relationships?.line ?? DEFAULT_NODE_FONT_HEX)
}

/** Edge label font and background from theme (RelationshipColorValues.label, labelBg) for readable connector text. */
function getEdgeLabelColors(
  viewmodel: DrawioViewModelLike,
  color: string | undefined,
): { font: string; background: string } {
  const values = getThemeColorValues(viewmodel, color ?? 'gray', 'gray')
  const rel = values.relationships as RelationshipColorValues
  return {
    font: String(rel?.label ?? rel?.line ?? DEFAULT_NODE_FONT_HEX),
    background: String(rel?.labelBg ?? '#ffffff'),
  }
}

/**
 * Compute draw.io exit/entry anchors (0–1) from source to target bbox centers
 * so edges connect on the correct sides (LikeC4-style layout).
 */
function edgeAnchors(
  sourceBbox: BBox,
  targetBbox: BBox,
): { exitX: number; exitY: number; entryX: number; entryY: number } {
  const sCx = sourceBbox.x + sourceBbox.width / 2
  const sCy = sourceBbox.y + sourceBbox.height / 2
  const tCx = targetBbox.x + targetBbox.width / 2
  const tCy = targetBbox.y + targetBbox.height / 2
  const dx = tCx - sCx
  const dy = tCy - sCy
  const hor = Math.abs(dx) >= Math.abs(dy)
  const exitXWhenHor = dx >= 0 ? 1 : 0
  const exitYWhenVert = dy >= 0 ? 1 : 0
  const entryXWhenHor = dx >= 0 ? 0 : 1
  const entryYWhenVert = dy >= 0 ? 0 : 1
  const exitX = hor ? exitXWhenHor : 0.5
  const exitY = hor ? 0.5 : exitYWhenVert
  const entryX = hor ? entryXWhenHor : 0.5
  const entryY = hor ? 0.5 : entryYWhenVert
  return { exitX, exitY, entryX, entryY }
}

/** Normalize one waypoint to [x, y]; returns one element or empty. Called per element via flatMap. */
function normalizeEdgePoint(pt: number[] | { x: number; y: number }): [number, number][] {
  if (Array.isArray(pt) && pt.length >= 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
    return [[pt[0], pt[1]]]
  }
  const o = pt as { x?: number; y?: number }
  if (typeof o.x === 'number' && typeof o.y === 'number') {
    return [[o.x, o.y]]
  }
  return []
}

/** Build HTML value for a vertex cell (title only or title + description). */
function buildNodeValueHtml(
  title: string,
  desc: string,
  isContainer: boolean,
  fontHex: string,
  fontFamily: string,
  fontSizePx: number,
): string {
  if (isContainer) return ''
  if (desc !== '') {
    return `<div style="box-sizing:border-box;width:100%;min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:${fontHex};font-family:${fontFamily};"><b style="font-size:${fontSizePx}px;">${
      escapeHtml(title)
    }</b><br/><span style="font-weight:normal;font-size:${fontSizePx}px;">${escapeHtml(desc)}</span></div>`
  }
  return `<div style="box-sizing:border-box;width:100%;min-height:100%;display:flex;align-items:center;justify-content:center;text-align:center;color:${fontHex};font-family:${fontFamily};"><b style="font-size:${fontSizePx}px;">${
    escapeHtml(title)
  }</b></div>`
}

/** Push "key=value" to parts when value is set; encodes value for style string (avoids repeated conditionals). */
function pushStylePart(parts: string[], key: string, value: string | undefined | null): void {
  if (value != null && value !== '') parts.push(`${key}=${encodeURIComponent(value)}`)
}

/** Push "key=value" for numeric value (no encoding). */
function pushStylePartNum(parts: string[], key: string, value: number | undefined | null): void {
  if (value != null) parts.push(`${key}=${value}`)
}

/** Build Draw.io link= style for navigateTo (empty string when no nav). DRY for node and container title. */
function buildNavLinkStyle(navTo: string): string {
  return navTo === '' ? '' : `link=${encodeURIComponent(`${DRAWIO_PAGE_LINK_PREFIX}${navTo}`)};`
}

/**
 * Flatten markdown/string and trim to single export string; empty when missing or empty-ish. DRY for node/edge fields.
 * Refs in markdown (`[[fqn]]`) are replaced with titles (see {@link resolveMarkdownRefs}), the rest of markdown is kept.
 */
function toExportString(
  raw: MarkdownOrString | string | undefined | null,
  viewmodel?: DrawioViewModelLike,
): string {
  const flat = raw != null ? flattenMarkdownOrString(raw as MarkdownOrString) : null
  if (flat == null || isEmptyish(flat)) return ''
  const isMarkdown = raw != null && typeof raw === 'object' && raw.md != null
  return (isMarkdown ? resolveMarkdownRefs(flat, viewmodel?.$model?.resolveMarkdownRef) : flat).trim()
}

/** Serialize links array to style-safe JSON string (empty when none). DRY for node and edge links. */
function linksToStyleJson(links: readonly { url: string; title?: string }[] | undefined): string {
  if (!Array.isArray(links) || links.length === 0) return ''
  return encodeURIComponent(JSON.stringify(links.map(l => ({ url: l.url, title: l.title }))))
}

/** Serialize metadata object to style-safe JSON string (empty when none). DRY for edge metadata. */
function metadataToStyleJson(metadata: Record<string, string | string[]> | undefined): string {
  if (
    metadata == null ||
    typeof metadata !== 'object' ||
    Array.isArray(metadata) ||
    Object.keys(metadata).length === 0
  ) {
    return ''
  }
  return encodeURIComponent(JSON.stringify(metadata))
}

const HEX_COLOR_RE = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/

/** Params for building node LikeC4 style string (single conceptual object — Clean Code). */
type NodeLikec4StyleParams = {
  desc: string
  tech: string
  notes: string
  tagList: string
  navTo: string
  iconName: string
  summaryStr: string
  linksJson: string
  borderVal: string | undefined
  containerOpacityNum: number | undefined
  strokeWidth: string
  colorNameForRoundtrip: string
  nodeStyle: { size?: string; padding?: string; textSize?: string; iconPosition?: string } | undefined
  strokeHex: string
  nodeNotation: string | undefined
}

/** Build LikeC4 style string (likec4Description=...; etc.) for round-trip. */
function buildLikec4StyleForNode(params: NodeLikec4StyleParams): string {
  const parts: string[] = []
  pushStylePart(parts, 'likec4Description', params.desc)
  pushStylePart(parts, 'likec4Technology', params.tech)
  pushStylePart(parts, 'likec4Notes', params.notes)
  pushStylePart(parts, 'likec4Tags', params.tagList)
  pushStylePart(parts, 'likec4NavigateTo', params.navTo)
  pushStylePart(parts, 'likec4Icon', params.iconName)
  pushStylePart(parts, 'likec4Summary', params.summaryStr)
  if (params.linksJson !== '') parts.push(`likec4Links=${params.linksJson}`)
  pushStylePart(parts, 'likec4Border', params.borderVal)
  pushStylePartNum(parts, 'likec4Opacity', params.containerOpacityNum)
  pushStylePart(parts, 'likec4StrokeWidth', params.strokeWidth)
  if (params.colorNameForRoundtrip !== '') parts.push(`likec4ColorName=${params.colorNameForRoundtrip}`)
  pushStylePart(parts, 'likec4Size', params.nodeStyle?.size)
  pushStylePart(parts, 'likec4Padding', params.nodeStyle?.padding)
  pushStylePart(parts, 'likec4TextSize', params.nodeStyle?.textSize)
  pushStylePart(parts, 'likec4IconPosition', params.nodeStyle?.iconPosition)
  if (params.strokeHex && HEX_COLOR_RE.test(params.strokeHex)) {
    pushStylePart(parts, 'likec4StrokeColor', params.strokeHex)
  }
  pushStylePart(parts, 'likec4Notation', params.nodeNotation ?? undefined)
  return parts.length > 0 ? parts.join(';') + ';' : ''
}

/** Bridge-managed style for leanix profile (vertex): likec4Id, likec4Kind, likec4ViewId, projectId, leanixFactSheetType. */
function buildBridgeManagedStyleForNode(
  nodeId: string,
  nodeKind: string,
  viewId: string,
  options: GenerateDrawioOptions | undefined,
): string {
  if (options?.profile !== 'leanix') return ''
  const parts = [
    'bridgeManaged=true',
    `likec4Id=${encodeURIComponent(nodeId)}`,
    `likec4Kind=${encodeURIComponent(nodeKind)}`,
    `likec4ViewId=${encodeURIComponent(viewId)}`,
  ]
  if (options.projectId != null && options.projectId !== '') {
    parts.push(`likec4ProjectId=${encodeURIComponent(options.projectId)}`)
  }
  const factSheetType = options.leanixFactSheetTypeByKind?.[nodeKind]
  if (factSheetType != null && factSheetType !== '') {
    parts.push(`leanixFactSheetType=${encodeURIComponent(factSheetType)}`)
  }
  return parts.join(';') + ';'
}

/** Bridge-managed style for leanix profile (edge): likec4RelationId, bridgeManaged. */
function buildBridgeManagedStyleForEdge(
  relationId: string,
  options: GenerateDrawioOptions | undefined,
): string {
  if (options?.profile !== 'leanix') return ''
  return `bridgeManaged=true;likec4RelationId=${encodeURIComponent(relationId)};`
}

/** Build mxUserObject XML from customData for round-trip; returns empty string when customData is missing or empty. */
function buildMxUserObjectXml(customData: Record<string, string> | undefined): string {
  if (
    !customData ||
    typeof customData !== 'object' ||
    Array.isArray(customData) ||
    Object.keys(customData).length === 0
  ) {
    return ''
  }
  return (
    '\n  <mxUserObject>' +
    Object.entries(customData)
      .map(([k, v]) => {
        const safeV = typeof v === 'string' ? v : (v != null ? String(v) : '')
        return `<data key="${escapeXml(k)}">${escapeXml(safeV)}</data>`
      })
      .join('') +
    '</mxUserObject>'
  )
}

/** Build LikeC4 style string for an edge (likec4Description=...; etc.) for round-trip. */
function buildLikec4StyleForEdge(params: {
  edgeDesc: string
  edgeTech: string
  edgeNotes: string
  edgeNavTo: string
  edgeKind: string | undefined
  edgeNotation: string | undefined
  edgeLinksJson: string
  edgeMetadataJson: string
}): string {
  const parts: string[] = []
  pushStylePart(parts, 'likec4Description', params.edgeDesc)
  pushStylePart(parts, 'likec4Technology', params.edgeTech)
  pushStylePart(parts, 'likec4Notes', params.edgeNotes)
  pushStylePart(parts, 'likec4NavigateTo', params.edgeNavTo)
  pushStylePart(parts, 'likec4RelationshipKind', params.edgeKind ?? undefined)
  pushStylePart(parts, 'likec4Notation', params.edgeNotation ?? undefined)
  if (params.edgeLinksJson !== '') parts.push(`likec4Links=${params.edgeLinksJson}`)
  if (params.edgeMetadataJson !== '') parts.push(`likec4Metadata=${params.edgeMetadataJson}`)
  return parts.length > 0 ? parts.join(';') + ';' : ''
}

/** Escaped edge label for mxCell value (single responsibility). The edge style has html=1, so the label is HTML. */
function buildEdgeLabelValue(edge: Edge): string {
  return edge.label ? escapeXml(escapeHtml(edge.label)) : ''
}

/**
 * The layouted path of an edge (bezier points, absolute coordinates), or null when the view is not layouted.
 * Points are in drawing order: first at the source, unless the layout drew the edge from the target.
 */
function layoutedEdgePath(edge: Edge): ReadonlyArray<readonly [number, number]> | null {
  const points = (edge as { points?: ReadonlyArray<readonly [number, number]> }).points
  if (!Array.isArray(points) || points.length < 4 || (points.length - 1) % 3 !== 0) return null
  return points
}

/** Point at t = 0.5 of one cubic bezier piece. */
function cubicMidpoint(
  p0: readonly [number, number],
  p1: readonly [number, number],
  p2: readonly [number, number],
  p3: readonly [number, number],
): [number, number] {
  return [
    (p0[0] + 3 * p1[0] + 3 * p2[0] + p3[0]) / 8,
    (p0[1] + 3 * p1[1] + 3 * p2[1] + p3[1]) / 8,
  ]
}

type Pt = readonly [number, number]

/** Where the line through `a` along `da` meets the line through `b` along `db`, if ahead of `a`. */
function rayLineIntersection(a: Pt, da: Pt, b: Pt, db: Pt): [number, number] | null {
  const cross = da[0] * db[1] - da[1] * db[0]
  if (Math.abs(cross) < 1e-9 * Math.hypot(...da) * Math.hypot(...db)) return null
  const s = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / cross
  return s > 0 ? [a[0] + s * da[0], a[1] + s * da[1]] : null
}

/**
 * draw.io waypoints for one cubic bezier piece. draw.io's curved style (mxPolyline.paintCurvedLine) draws
 * quadratic curves that use the waypoints as control points and pass through the midpoints between them.
 * Two waypoints where the end tangents meet the tangent at t = 0.5 make the drawn curve pass through the
 * piece's ends and its middle with the same tangents there. S-shaped pieces, and pieces where those points are
 * missing or far out (nearly straight ones), are split in half and each half is placed the same way.
 */
function curvedPieceWaypoints(p0: Pt, c1: Pt, c2: Pt, p3: Pt, depth = 0): [number, number][] {
  const sub = (a: Pt, b: Pt): [number, number] => [a[0] - b[0], a[1] - b[1]]
  const half = (a: Pt, b: Pt): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const mid = cubicMidpoint(p0, c1, c2, p3)
  const midTangent = sub(sub(p3, p0), sub(c1, c2))
  const w1 = rayLineIntersection(p0, sub(c1, p0), mid, midTangent)
  const w2 = rayLineIntersection(p3, sub(c2, p3), mid, midTangent)
  const chord = sub(p3, p0)
  const cross = (u: Pt, v: Pt) => u[0] * v[1] - u[1] * v[0]
  const sShaped = cross(chord, sub(c1, p0)) * cross(chord, sub(c2, p0)) < 0
  const reach = Math.hypot(...chord) / 2
  if (!sShaped && w1 && w2 && Math.hypot(...sub(w1, p0)) <= reach && Math.hypot(...sub(w2, p3)) <= reach) {
    return [w1, w2]
  }
  if (depth >= 2) return [[c1[0], c1[1]], [c2[0], c2[1]]]
  const a = half(p0, c1), b = half(c1, c2), c = half(c2, p3)
  const d = half(a, b), e = half(b, c)
  return [
    ...curvedPieceWaypoints(p0, a, d, mid, depth + 1),
    ...curvedPieceWaypoints(mid, e, c, p3, depth + 1),
  ]
}

/**
 * Waypoints that follow the layouted path: the corners of an orthogonal path, or for a curved path two
 * waypoints per bezier piece that make draw.io's curved style follow it (see curvedPieceWaypoints).
 * Without them, edges between the same two nodes share their anchors and are drawn on top of each other.
 */
function layoutedEdgeWaypoints(points: ReadonlyArray<readonly [number, number]>): {
  waypoints: [number, number][]
  ortho: boolean
} {
  if (isOrthoSpline(points as ReadonlyArray<[number, number]>)) {
    const corners = splineToPolyline(points as ReadonlyArray<[number, number]>).slice(1, -1)
    return { waypoints: corners.map(({ x, y }): [number, number] => [x, y]), ortho: true }
  }
  const waypoints: [number, number][] = []
  for (let i = 0; i + 3 < points.length; i += 3) {
    waypoints.push(...curvedPieceWaypoints(points[i]!, points[i + 1]!, points[i + 2]!, points[i + 3]!))
  }
  return { waypoints, ortho: false }
}

/** Anchor (0–1) of a point on a node's bounds, for draw.io's exit/entry style. */
function anchorOf(point: readonly [number, number], bbox: BBox): { x: number; y: number } {
  const clamp01 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000
  return {
    x: bbox.width > 0 ? clamp01((point[0] - bbox.x) / bbox.width) : 0.5,
    y: bbox.height > 0 ? clamp01((point[1] - bbox.y) / bbox.height) : 0.5,
  }
}

function distanceToBBox(point: readonly [number, number], bbox: BBox): number {
  const dx = Math.max(bbox.x - point[0], 0, point[0] - (bbox.x + bbox.width))
  const dy = Math.max(bbox.y - point[1], 0, point[1] - (bbox.y + bbox.height))
  return Math.hypot(dx, dy)
}

/** Edge route for draw.io: explicit round-trip waypoints, or the layouted path with anchors where it meets the nodes. */
type EdgeRoute = {
  points: [number, number][]
  anchors?: { exitX: number; exitY: number; entryX: number; entryY: number }
  ortho?: boolean
}

function computeEdgeRoute(
  edge: Edge,
  layout: DiagramLayoutState,
  edgeWaypoints: GenerateDrawioOptions['edgeWaypoints'],
  layoutOverride?: GenerateDrawioOptions['layoutOverride'],
): EdgeRoute {
  const rawEdgePoints = edgeWaypoints?.[`${edge.source}|${edge.target}|${edge.id}`] ??
    edgeWaypoints?.[`${edge.source}|${edge.target}`]
  if (Array.isArray(rawEdgePoints)) {
    return { points: rawEdgePoints.flatMap(normalizeEdgePoint) }
  }
  const path = layoutedEdgePath(edge)
  const sourceBbox = layout.bboxes.get(edge.source)
  const targetBbox = layout.bboxes.get(edge.target)
  // If either endpoint's bbox was overridden, edge.points still reflect the original layout and
  // no longer match the new node positions. Fall back to bbox-derived anchors (empty points).
  if (
    !path || !sourceBbox || !targetBbox
    || layoutOverride?.[edge.source] || layoutOverride?.[edge.target]
  ) return { points: [] }
  // The layout may draw the edge from the target (e.g. dir: back), draw.io always goes from source to target
  const first = path[0]!
  const ordered = distanceToBBox(first, sourceBbox) <= distanceToBBox(first, targetBbox) ? path : [...path].reverse()
  const { waypoints, ortho } = layoutedEdgeWaypoints(ordered)
  const exit = anchorOf(ordered[0]!, sourceBbox)
  const entry = anchorOf(ordered[ordered.length - 1]!, targetBbox)
  return {
    points: waypoints.map(([x, y]): [number, number] => [x + layout.offsetX, y + layout.offsetY]),
    anchors: { exitX: exit.x, exitY: exit.y, entryX: entry.x, entryY: entry.y },
    ortho,
  }
}

/** Edge waypoints → mxGeometry XML (single responsibility). */
function buildEdgeGeometryXml(route: EdgeRoute): string {
  const edgePoints = route.points
  const hasPoints = edgePoints.length > 0
  if (!hasPoints) return '<mxGeometry relative="1" as="geometry" />'
  const pointsXml = '<Array as="points">' +
    edgePoints
      .map(([px, py]) => `<mxPoint x="${Math.round(px)}" y="${Math.round(py)}"/>`)
      .join('') +
    '</Array>'
  return `<mxGeometry relative="1" as="geometry">${pointsXml}</mxGeometry>`
}

/** Full edge style string for mxCell (arrows, anchors, stroke, dash, label, likec4 roundtrip, optional bridge-managed). */
function buildEdgeStyleString(
  edge: Edge,
  layout: DiagramLayoutState,
  viewmodel: DrawioViewModelLike,
  label: string,
  options: GenerateDrawioOptions | undefined,
  route: EdgeRoute,
): string {
  const { bboxes, fontFamily } = layout
  const sourceBbox = bboxes.get(edge.source)
  const targetBbox = bboxes.get(edge.target)
  const anchors = route.anchors ?? (sourceBbox && targetBbox
    ? edgeAnchors(sourceBbox, targetBbox)
    : { exitX: 1, exitY: 0.5, entryX: 0, entryY: 0.5 })
  const anchorStyle = `exitX=${anchors.exitX};exitY=${anchors.exitY};entryX=${anchors.entryX};entryY=${anchors.entryY};`
  // A layouted route: orthogonal segments through its corners, or a smooth curve through its waypoints
  const routeStyle = route.anchors == null || route.points.length === 0
    ? ''
    : route.ortho
    ? 'edgeStyle=orthogonalEdgeStyle;'
    : 'curved=1;'
  const strokeColor = getEdgeStrokeColor(viewmodel, edge.color)
  const dashStyle = edge.line === 'dashed'
    ? 'dashed=1;'
    : edge.line === 'dotted'
    ? 'dashed=1;dashPattern=1 1;'
    : ''
  const endArrow = drawioArrow(edge.head)
  const startArrow = edge.tail == null || edge.tail === 'none' ? 'none' : drawioArrow(edge.tail)
  const edgeDesc = toExportString(edge.description, viewmodel)
  const edgeTech = toExportString(edge.technology)
  const edgeNotes = toExportString(edge.notes, viewmodel)
  const edgeNavTo = toNonEmptyString(edge.navigateTo)
  const edgeKind = edgeOptionalFields.getKind(edge)
  const edgeNotation = edgeOptionalFields.getNotation(edge)
  const edgeLinks = edgeOptionalFields.getLinks(edge)
  const edgeLinksJson = linksToStyleJson(edgeLinks)
  const edgeMetadata = edgeOptionalFields.getMetadata(edge)
  const edgeMetadataJson = metadataToStyleJson(edgeMetadata)
  const edgeLikec4Style = buildLikec4StyleForEdge({
    edgeDesc,
    edgeTech,
    edgeNotes,
    edgeNavTo,
    edgeKind,
    edgeNotation,
    edgeLinksJson,
    edgeMetadataJson,
  })
  const edgeBridgeStyle = buildBridgeManagedStyleForEdge(edge.id, options)
  const edgeLabelColors = getEdgeLabelColors(viewmodel, edge.color)
  const edgeLabelStyle = label === ''
    ? ''
    : `fontColor=${edgeLabelColors.font};fontSize=12;align=center;verticalAlign=middle;labelBackgroundColor=none;fontFamily=${
      encodeURIComponent(fontFamily)
    };`
  return `endArrow=${endArrow};startArrow=${startArrow};html=1;rounded=0;${routeStyle}${anchorStyle}strokeColor=${strokeColor};strokeWidth=2;${dashStyle}${edgeLabelStyle}${edgeLikec4Style}${edgeBridgeStyle}`
}

/** Build a single edge mxCell XML (orchestrator: label + geometry + style + assembly). */
function buildEdgeCellXml(
  edge: Edge,
  layout: DiagramLayoutState,
  options: GenerateDrawioOptions | undefined,
  viewmodel: DrawioViewModelLike,
  getCellId: (nodeId: NodeId) => string,
  edgeCellId: string,
): string {
  const { defaultParentId } = layout
  const sourceId = getCellId(edge.source)
  const targetId = getCellId(edge.target)
  const label = buildEdgeLabelValue(edge)
  const route = computeEdgeRoute(edge, layout, options?.edgeWaypoints, options?.layoutOverride)
  const edgeGeometryXml = buildEdgeGeometryXml(route)
  const styleStr = buildEdgeStyleString(edge, layout, viewmodel, label, options, route)
  const edgeCustomData = edgeOptionalFields.getCustomData(edge)
  const edgeUserObjectXml = buildMxUserObjectXml(edgeCustomData)
  return `<mxCell id="${edgeCellId}" value="${label}" style="${styleStr}" edge="1" parent="${defaultParentId}" source="${sourceId}" target="${targetId}">
  ${edgeGeometryXml}${edgeUserObjectXml}
</mxCell>`
}

/** Result of building one node's cell(s): vertex XML and optional container title cell (single responsibility). */
type NodeCellResult = { vertexXml: string; titleCellXml?: string; isContainer: boolean }

/** All data needed to build node cell XML (Clean Code: one level of abstraction — data then XML). */
type NodeCellExportData = {
  id: string
  parentId: string
  x: number
  y: number
  width: number
  height: number
  value: string
  styleStr: string
  userObjectXml: string
  navTo: string
  isContainer: boolean
  fontFamily: string
  title?: string
  titleCellId?: string
  containerTitleFontSizePx?: number
  containerTitleColor?: string
}

/** Geometry for one node cell: id, parent, position, size (single responsibility). */
function computeNodeGeometry(
  node: Node,
  layout: DiagramLayoutState,
  getCellId: (nodeId: NodeId) => string,
): { id: string; parentId: string; x: number; y: number; width: number; height: number } {
  const { bboxes, defaultParentId, nodeIdsInView } = layout
  const id = getCellId(node.id)
  const bbox = bboxes.get(node.id)!
  const { width, height } = bbox
  const parentId = node.parent != null && nodeIdsInView.has(node.parent)
    ? getCellId(node.parent)
    : defaultParentId
  const parentBbox = node.parent != null ? bboxes.get(node.parent) : undefined
  const x = parentBbox == null ? bbox.x + layout.offsetX : bbox.x - parentBbox.x
  const y = parentBbox == null ? bbox.y + layout.offsetY : bbox.y - parentBbox.y
  return { id, parentId, x, y, width, height }
}

/** Style parts and value for one node (colors, stroke, likec4 roundtrip style, value HTML). */
function computeNodeStylePartsAndValue(
  node: Node,
  layout: DiagramLayoutState,
  options: GenerateDrawioOptions | undefined,
  viewmodel: DrawioViewModelLike,
): {
  value: string
  styleStr: string
  userObjectXml: string
  navTo: string
  isContainer: boolean
  title: string | undefined
  fontFamily: string
  containerTitleFontSizePx: number
  containerTitleColor: string
} {
  const {
    containerNodeIds,
    effectiveStyles,
    fontFamily,
    containerTitleFontSizePx,
    containerTitleColor,
  } = layout
  const strokeColorByNodeId = options?.strokeColorByNodeId
  const strokeWidthByNodeId = options?.strokeWidthByNodeId
  const isContainer = containerNodeIds.has(node.id)
  const nodeKind = (node as Node & { kind?: string }).kind ?? ''
  const title = node.title
  const desc = toExportString(node.description, viewmodel)
  const tech = toExportString(node.technology)
  const notes = toExportString(nodeOptionalFields.getNotes(node), viewmodel)
  const tags = nodeOptionalFields.getTags(node)
  const tagList = Array.isArray(tags) && tags.length > 0 ? tags.join(',') : ''
  const navTo = toNonEmptyString(nodeOptionalFields.getNavigateTo(node))
  const iconName = toNonEmptyString(nodeOptionalFields.getIcon(node))

  const isActor = nodeKind === 'actor' || node.shape === 'person'
  const shapeStyle = isContainer
    ? 'shape=rectangle;rounded=0;container=1;collapsible=0;startSize=0;'
    : isActor
    ? 'shape=actor;'
    : drawioShape(node.shape)
  const strokeColorOverride = strokeColorByNodeId?.[node.id]
  const strokeWidthOverride = strokeWidthByNodeId?.[node.id]
  const elemColors = strokeColorOverride
    ? applyStrokeColorOverride(getElementColors(viewmodel, node.color), strokeColorOverride)
    : getElementColors(viewmodel, node.color)
  const fillHex = elemColors?.fill ?? DEFAULT_NODE_FILL_HEX
  const strokeHex = elemColors?.stroke ?? DEFAULT_NODE_STROKE_HEX
  const fontHex = elemColors?.font ?? elemColors?.stroke ?? DEFAULT_NODE_FONT_HEX
  const colorStyle = `fillColor=${fillHex};strokeColor=${strokeHex};fontColor=${fontHex};`
  const nodeStyle = node.style as {
    border?: string
    opacity?: number
    size?: string
    padding?: string
    textSize?: TextSize
    iconPosition?: string
  } | undefined
  const fontSizePx = effectiveStyles.fontSize(nodeStyle?.textSize)
  const valueHtml = buildNodeValueHtml(title, desc, isContainer, fontHex, fontFamily, fontSizePx)
  const value = escapeXml(valueHtml)
  const borderVal = nodeStyle?.border
  const strokeWidth = strokeWidthOverride ?? getDefaultStrokeWidth(borderVal, isContainer)
  const strokeWidthStyle = strokeWidth !== '' ? `strokeWidth=${strokeWidth};` : ''
  const containerDashed = getContainerDashedStyle(isContainer, borderVal)
  const containerOpacityNum = isContainer === true ? (nodeStyle?.opacity ?? DEFAULT_CONTAINER_OPACITY) : undefined
  const fillOpacityStyle = containerOpacityNum != null && isContainer === true
    ? `fillOpacity=${Math.min(100, Math.max(0, containerOpacityNum))};`
    : ''
  const summaryStr = toExportString(nodeOptionalFields.getSummary(node), viewmodel)
  const links = nodeOptionalFields.getLinks(node)
  const linksJson = linksToStyleJson(links)
  const colorNameForRoundtrip = node.color ? encodeURIComponent(String(node.color)) : ''

  const nodeNotation = nodeOptionalFields.getNotation(node)
  const likec4Style = buildLikec4StyleForNode({
    desc,
    tech,
    notes,
    tagList,
    navTo,
    iconName,
    summaryStr,
    linksJson,
    borderVal,
    containerOpacityNum,
    strokeWidth,
    colorNameForRoundtrip,
    nodeStyle,
    strokeHex,
    nodeNotation,
  })
  const bridgeStyle = buildBridgeManagedStyleForNode(node.id, nodeKind, layout.view.id, options)
  const likec4StyleWithBridge = likec4Style + bridgeStyle

  const nodeCustomData = nodeOptionalFields.getCustomData(node)
  const userObjectXml = buildMxUserObjectXml(nodeCustomData)

  const navLinkStyle = buildNavLinkStyle(navTo)
  const vertexTextStyle = isContainer
    ? 'align=left;verticalAlign=top;overflow=fill;whiteSpace=wrap;html=1;'
    : `align=center;verticalAlign=middle;verticalLabelPosition=middle;labelPosition=center;fontSize=${fontSizePx};fontStyle=1;spacingTop=4;spacingLeft=2;spacingRight=2;spacingBottom=2;overflow=fill;whiteSpace=wrap;html=1;fontFamily=${
      encodeURIComponent(fontFamily)
    };`

  // vertexTextStyle already includes html=1; for both container and non-container
  const styleStr =
    `${vertexTextStyle}${shapeStyle}${colorStyle}${strokeWidthStyle}${containerDashed}${fillOpacityStyle}${navLinkStyle}${likec4StyleWithBridge}`

  return {
    value,
    styleStr,
    userObjectXml,
    navTo,
    isContainer,
    title,
    fontFamily,
    containerTitleFontSizePx,
    containerTitleColor,
  }
}

/** Orchestrator: compute node geometry + style/value, then merge into NodeCellExportData. */
function computeNodeCellExportData(
  node: Node,
  layout: DiagramLayoutState,
  options: GenerateDrawioOptions | undefined,
  viewmodel: DrawioViewModelLike,
  getCellId: (nodeId: NodeId) => string,
  containerTitleCellId: number,
): NodeCellExportData {
  const geometry = computeNodeGeometry(node, layout, getCellId)
  const styleAndValue = computeNodeStylePartsAndValue(node, layout, options, viewmodel)
  return {
    ...geometry,
    value: styleAndValue.value,
    styleStr: styleAndValue.styleStr,
    userObjectXml: styleAndValue.userObjectXml,
    navTo: styleAndValue.navTo,
    isContainer: styleAndValue.isContainer,
    fontFamily: styleAndValue.fontFamily,
    ...(styleAndValue.isContainer && {
      title: styleAndValue.title ?? '',
      titleCellId: String(containerTitleCellId),
      containerTitleFontSizePx: styleAndValue.containerTitleFontSizePx,
      containerTitleColor: styleAndValue.containerTitleColor,
    }),
  }
}

/** Build node vertex mxCell XML from precomputed data (single responsibility — XML assembly only). mxUserObject before mxGeometry for parser/roundtrip (align with draw.io expectations). */
function buildNodeCellXml(data: NodeCellExportData): NodeCellResult {
  const geometryLine = `<mxGeometry height="${Math.round(data.height)}" width="${Math.round(data.width)}" x="${
    Math.round(data.x)
  }" y="${Math.round(data.y)}" as="geometry" />`
  const innerContent = data.userObjectXml !== '' ? `${data.userObjectXml}\n  ${geometryLine}` : `\n  ${geometryLine}`
  const userObjectLabel = data.isContainer && data.title != null ? escapeXml(data.title) : data.value
  const cellXml = data.navTo === ''
    ? `<mxCell id="${data.id}" value="${data.value}" style="${data.styleStr}" vertex="1" parent="${data.parentId}">\n  ${innerContent}\n</mxCell>`
    : `<UserObject label="${userObjectLabel}" link="${DRAWIO_PAGE_LINK_PREFIX}${
      escapeXml(data.navTo)
    }" id="${data.id}">\n  <mxCell parent="${data.parentId}" style="${data.styleStr}" value="${data.value}" vertex="1">\n  ${innerContent}\n</mxCell>\n</UserObject>`

  if (!data.isContainer) return { vertexXml: cellXml, isContainer: false }

  // computeNodeCellExportData sets title/titleCellId/containerTitle* only when isContainer (guarded above)
  const titleCellXml = buildContainerTitleCellXml(
    data.title ?? '',
    data.titleCellId ?? data.id,
    data.navTo,
    data.id,
    data.fontFamily,
    data.containerTitleFontSizePx ?? 12,
    data.containerTitleColor ?? CONTAINER_TITLE_COLOR,
  )
  return { vertexXml: cellXml, titleCellXml, isContainer: true }
}

/** Build container title cell XML (child of container, relative position CONTAINER_TITLE_INSET_*). */
function buildContainerTitleCellXml(
  title: string,
  titleId: string,
  navTo: string,
  containerId: string,
  fontFamily: string,
  fontSizePx: number,
  colorHex: string,
): string {
  const titleValue = escapeXml(title)
  const titleWidth = Math.max(
    CONTAINER_TITLE_MIN_WIDTH_PX,
    Math.min(CONTAINER_TITLE_MAX_WIDTH_PX, title.length * CONTAINER_TITLE_CHAR_WIDTH_PX),
  )
  const titleHeight = CONTAINER_TITLE_HEIGHT_PX
  const titleX = CONTAINER_TITLE_INSET_X
  const titleY = CONTAINER_TITLE_INSET_Y
  const navLinkStyle = buildNavLinkStyle(navTo)
  const titleStyle =
    `shape=text;html=1;fillColor=none;strokeColor=none;align=left;verticalAlign=top;fontSize=${fontSizePx};fontStyle=1;fontColor=${colorHex};fontFamily=${
      encodeURIComponent(fontFamily)
    };${navLinkStyle}`
  if (navTo === '') {
    return `<mxCell id="${titleId}" value="${titleValue}" style="${titleStyle}" vertex="1" parent="${containerId}">\n  <mxGeometry x="${
      Math.round(titleX)
    }" y="${Math.round(titleY)}" width="${titleWidth}" height="${titleHeight}" as="geometry" />\n</mxCell>`
  }
  const titleInner =
    `<mxCell parent="${containerId}" style="${titleStyle}" value="${titleValue}" vertex="1">\n  <mxGeometry x="${
      Math.round(titleX)
    }" y="${Math.round(titleY)}" width="${titleWidth}" height="${titleHeight}" as="geometry" />\n</mxCell>`
  return `<UserObject label="${escapeXml(title)}" link="${DRAWIO_PAGE_LINK_PREFIX}${
    escapeXml(navTo)
  }" id="${titleId}">\n  ${titleInner}\n</UserObject>`
}

/** View title for diagram name and root cell (single source of truth). */
function getViewTitle(view: View): string | null {
  return typeof (view as { title?: string | null }).title === 'string'
    ? (view as { title: string }).title
    : null
}

/** Normalize view description from txt/md/string to plain string (single responsibility), refs in markdown are resolved. */
function getViewDescriptionString(viewmodel: DrawioViewModelLike): string {
  const raw = (viewmodel.$view as { description?: unknown }).description
  if (raw != null && typeof raw === 'object' && 'txt' in raw) return String((raw as { txt: string }).txt)
  if (raw != null && typeof raw === 'object' && 'md' in raw) {
    return resolveMarkdownRefs(String((raw as { md: string }).md), viewmodel.$model?.resolveMarkdownRef)
  }
  if (typeof raw === 'string') return raw
  return ''
}

/** Root-cell style tokens for leanix profile (bridgeManaged, likec4ViewId, likec4ProjectId). */
function getLeanixRootStyleParts(view: View, options: GenerateDrawioOptions): string[] {
  const parts = ['bridgeManaged=true;', `likec4ViewId=${encodeURIComponent(view.id)};`]
  if (options.projectId != null && options.projectId !== '') {
    parts.push(`likec4ProjectId=${encodeURIComponent(options.projectId)};`)
  }
  return parts
}

/** Build root cell style string from view metadata (title, description, notation) for round-trip; when profile is 'leanix' adds likec4ViewId, likec4ProjectId, bridgeManaged. */
function buildRootCellStyle(viewmodel: DrawioViewModelLike, options: GenerateDrawioOptions | undefined): string {
  const view = viewmodel.$view
  const viewTitle = getViewTitle(view)
  const viewDesc = getViewDescriptionString(viewmodel)
  const viewDescEnc = viewDesc.trim() !== '' ? encodeURIComponent(viewDesc.trim()) : ''
  const viewNotationRaw = (view as unknown as { notation?: unknown }).notation
  const viewNotation = typeof viewNotationRaw === 'string' && viewNotationRaw !== '' ? viewNotationRaw : undefined
  const viewNotationEnc = viewNotation != null ? encodeURIComponent(viewNotation) : ''
  const rootParts: string[] = [
    'rounded=1;whiteSpace=wrap;html=1;fillColor=none;strokeColor=none;',
    `likec4ViewTitle=${encodeURIComponent(viewTitle ?? view.id)};`,
    viewDescEnc !== '' ? `likec4ViewDescription=${viewDescEnc};` : '',
    viewNotationEnc !== '' ? `likec4ViewNotation=${viewNotationEnc};` : '',
  ]
  if (options?.profile === 'leanix') {
    rootParts.push(...getLeanixRootStyleParts(view, options))
  }
  return rootParts.join('')
}

/**
 * Map LikeC4 RelationshipArrowType to draw.io endArrow/startArrow style value.
 */
function drawioArrow(arrow: string | undefined | null): string {
  switch (arrow) {
    case 'none':
      return 'none'
    case 'open':
    case 'onormal':
    case 'vee':
      return 'open'
    case 'diamond':
    case 'odiamond':
      return 'diamond'
    case 'dot':
    case 'odot':
      return 'oval'
    case 'crow':
      return 'block'
    case 'normal':
    default:
      return 'block'
  }
}

/** Draw.io export profile: default (round-trip) or leanix (bridge-managed metadata for LeanIX interoperability). */
export type DrawioExportProfile = 'default' | 'leanix'

/** Optional overrides for round-trip (e.g. from parsed comment blocks). Keys are node/edge ids from the view. */
export type GenerateDrawioOptions = {
  /** Node id -> bbox to use instead of viewmodel layout */
  layoutOverride?: Record<string, BBox>
  /** Node id -> stroke color hex (e.g. from likec4.strokeColor.vertices comment) */
  strokeColorByNodeId?: Record<string, string>
  /** Node id -> stroke width (e.g. from likec4.strokeWidth.vertices comment) */
  strokeWidthByNodeId?: Record<string, string>
  /** Edge waypoints: key "source|target" or "source|target|edgeId" (FQN, optional id for parallel edges), value = [x,y][] (e.g. from likec4.edge.waypoints comment) */
  edgeWaypoints?: Record<string, number[][]>
  /**
   * If false, embed raw mxGraphModel XML inside <diagram> (no base64/deflate). Draw.io accepts both.
   * generateDrawio/generateDiagramContent default to compressed when options omitted; buildDrawioExportOptionsFromSource defaults compressed: false so CLI/playground get readable XML unless overridden.
   */
  compressed?: boolean
  /**
   * ISO timestamp for mxfile modified attribute. When omitted, uses current time (output non-deterministic).
   * Set for deterministic output (e.g. tests, content-addressable storage).
   */
  modified?: string
  /**
   * Export profile. When 'leanix', adds bridge-managed metadata (likec4Id, likec4Kind, likec4ViewId,
   * likec4ProjectId, likec4RelationId, bridgeManaged) for round-trip and LeanIX interoperability.
   */
  profile?: DrawioExportProfile
  /** Project id (included when profile is 'leanix' as likec4ProjectId). */
  projectId?: string
  /** Optional mapping of element kind -> LeanIX fact sheet type (included when profile is 'leanix' as leanixFactSheetType on vertices). */
  leanixFactSheetTypeByKind?: Record<string, string>
}

/** Result of layout phase: bboxes, offsets, and shared styling so cell-building phase stays readable. */
type DiagramLayoutState = {
  view: View
  bboxes: Map<NodeId, BBox>
  containerNodeIds: Set<NodeId>
  sortedNodes: Node[]
  offsetX: number
  offsetY: number
  canvasWidth: number
  canvasHeight: number
  defaultParentId: string
  rootId: string
  effectiveStyles: LikeC4Styles
  fontFamily: string
  containerTitleFontSizePx: number
  containerTitleColor: string
  nodeIdsInView: Set<NodeId>
}

const DEFAULT_BBOX: BBox = {
  x: 0,
  y: 0,
  width: DEFAULT_NODE_WIDTH,
  height: DEFAULT_NODE_HEIGHT,
}

/** True when bbox equals default (unlaid) dimensions. */
function isDefaultBbox(b: BBox): boolean {
  return (
    b.x === DEFAULT_BBOX.x &&
    b.y === DEFAULT_BBOX.y &&
    b.width === DEFAULT_BBOX.width &&
    b.height === DEFAULT_BBOX.height
  )
}

/** Spread nodes that share the same default bbox vertically so they don't overlap (single responsibility). */
function spreadUnlaidNodesOverVertical(
  bboxes: Map<NodeId, BBox>,
  sortedNodes: Node[],
  containerNodeIds: Set<NodeId>,
): void {
  const bboxKey = (b: BBox) => `${b.x},${b.y},${b.width},${b.height}`
  const nonContainerNodes = sortedNodes.filter(n => !containerNodeIds.has(n.id))
  const byBbox = new Map<string, Node[]>()
  for (const n of nonContainerNodes) {
    const b = bboxes.get(n.id)
    if (!b) continue
    const key = bboxKey(b)
    const list = byBbox.get(key) ?? []
    list.push(n)
    byBbox.set(key, list)
  }
  for (const bboxNodes of byBbox.values()) {
    if (bboxNodes.length <= 1) continue
    const firstNode = bboxNodes[0]
    const firstBbox = firstNode ? bboxes.get(firstNode.id) : undefined
    if (firstBbox && isDefaultBbox(firstBbox)) {
      bboxNodes.forEach((node, i) => {
        bboxes.set(node.id, {
          ...firstBbox,
          x: firstBbox.x,
          y: firstBbox.y + i * (firstBbox.height + NODES_SPREAD_GAP),
        })
      })
    }
  }
}

/** Wrap container bboxes around children when container has default bbox (single responsibility). */
function computeContainerBboxesFromChildren(
  bboxes: Map<NodeId, BBox>,
  containerNodeIds: Set<NodeId>,
  sortedNodes: Node[],
  nodeIdsInView: Set<NodeId>,
  containerPadding: number,
  containerPaddingVertical: number,
): void {
  const containerNodesSorted = [...sortedNodes]
    .filter(n => containerNodeIds.has(n.id))
    .sort((a, b) => (b.level ?? 0) - (a.level ?? 0))
  for (const node of containerNodesSorted) {
    const children = nodeOptionalFields.getChildren(node) ?? []
    const inView = children.filter((id: NodeId) => nodeIdsInView.has(id))
    if (inView.length === 0) continue
    const initialBbox = bboxes.get(node.id)!
    if (!isDefaultBbox(initialBbox)) continue
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity
    for (const cid of inView) {
      const b = bboxes.get(cid)
      if (!b) continue
      minX = Math.min(minX, b.x)
      minY = Math.min(minY, b.y)
      maxX = Math.max(maxX, b.x + b.width)
      maxY = Math.max(maxY, b.y + b.height)
    }
    if (minX !== Infinity) {
      bboxes.set(node.id, {
        x: minX - containerPadding,
        y: minY - containerPaddingVertical,
        width: maxX - minX + 2 * containerPadding,
        height: maxY - minY + 2 * containerPaddingVertical,
      })
    }
  }
}

/** Compute canvas offsets to center content (single responsibility). */
function computeContentBoundsAndOffsets(bboxes: Map<NodeId, BBox>): {
  offsetX: number
  offsetY: number
  canvasWidth: number
  canvasHeight: number
} {
  let contentMinX = Infinity,
    contentMinY = Infinity,
    contentMaxX = -Infinity,
    contentMaxY = -Infinity
  for (const b of bboxes.values()) {
    contentMinX = Math.min(contentMinX, b.x)
    contentMinY = Math.min(contentMinY, b.y)
    contentMaxX = Math.max(contentMaxX, b.x + b.width)
    contentMaxY = Math.max(contentMaxY, b.y + b.height)
  }
  if (contentMinX === Infinity) contentMinX = 0
  if (contentMinY === Infinity) contentMinY = 0
  if (contentMaxX === -Infinity) contentMaxX = contentMinX + DEFAULT_CANVAS_WIDTH
  if (contentMaxY === -Infinity) contentMaxY = contentMinY + DEFAULT_CANVAS_HEIGHT
  const contentCx = contentMinX + (contentMaxX - contentMinX) / 2
  const contentCy = contentMinY + (contentMaxY - contentMinY) / 2
  return {
    offsetX: DEFAULT_CANVAS_WIDTH / 2 - contentCx,
    offsetY: DEFAULT_CANVAS_HEIGHT / 2 - contentCy,
    canvasWidth: DEFAULT_CANVAS_WIDTH,
    canvasHeight: DEFAULT_CANVAS_HEIGHT,
  }
}

/**
 * Layout phase: compute bboxes, container wrap, content bounds, and offsets.
 * Delegates to spreadUnlaidNodesOverVertical, computeContainerBboxesFromChildren, computeContentBoundsAndOffsets.
 */
function computeDiagramLayout(
  viewmodel: DrawioViewModelLike,
  options?: GenerateDrawioOptions,
): DiagramLayoutState {
  const view = viewmodel.$view
  const { nodes } = view
  const layoutOverride = options?.layoutOverride

  // 1) Sort nodes (roots first, then by hierarchy). Order is not critical for correctness (export is position-based).
  const sortedNodes = [...nodes].sort((a, b) => {
    if (isNil(a.parent) && isNil(b.parent)) return 0
    if (isNil(a.parent)) return -1
    if (isNil(b.parent)) return 1
    if (a.parent === b.parent) return 0
    if (a.id.startsWith(b.id + '.')) return 1
    if (b.id.startsWith(a.id + '.')) return -1
    return 0
  })

  const getBBox = (n: View['nodes'][number]): BBox => {
    const over = layoutOverride?.[n.id]
    if (over) return over
    const d = n as DiagramNode & { position?: [number, number]; size?: { width: number; height: number } }
    const x = typeof d.x === 'number' ? d.x : (Array.isArray(d.position) ? d.position[0] : 0)
    const y = typeof d.y === 'number' ? d.y : (Array.isArray(d.position) ? d.position[1] : 0)
    const width = typeof d.width === 'number' ? d.width : (d.size?.width ?? DEFAULT_NODE_WIDTH)
    const height = typeof d.height === 'number' ? d.height : (d.size?.height ?? DEFAULT_NODE_HEIGHT)
    return { x, y, width, height }
  }

  const bboxes = new Map<NodeId, BBox>()
  for (const node of sortedNodes) bboxes.set(node.id, getBBox(node))

  const nodeIdsInView = new Set<NodeId>((nodes as Node[]).map(n => n.id))
  const containerNodeIds = new Set(
    (nodes as Node[]).filter(n => {
      const ch = nodeOptionalFields.getChildren(n)
      return Array.isArray(ch) && ch.some((childId: NodeId) => nodeIdsInView.has(childId))
    }).map(n => n.id),
  )

  spreadUnlaidNodesOverVertical(bboxes, sortedNodes, containerNodeIds)

  // 4) Container bboxes from children + padding
  const effectiveStyles = getEffectiveStyles(viewmodel)
  const containerPadding = effectiveStyles.theme.spacing.xl
  const containerPaddingVertical = effectiveStyles.theme.spacing.xl + effectiveStyles.theme.spacing.md
  computeContainerBboxesFromChildren(
    bboxes,
    containerNodeIds,
    sortedNodes,
    nodeIdsInView,
    containerPadding,
    containerPaddingVertical,
  )

  // 5) Content bounds and offsets for root geometry
  const { offsetX, offsetY, canvasWidth, canvasHeight } = computeContentBoundsAndOffsets(bboxes)

  return {
    view,
    bboxes,
    containerNodeIds,
    sortedNodes,
    offsetX,
    offsetY,
    canvasWidth,
    canvasHeight,
    defaultParentId: '1',
    rootId: '0',
    effectiveStyles,
    fontFamily: LIKEC4_FONT_FAMILY,
    containerTitleFontSizePx: Math.round(effectiveStyles.theme.textSizes.xs),
    containerTitleColor: CONTAINER_TITLE_COLOR,
    nodeIdsInView,
  }
}

/**
 * Generate DrawIO (mxGraph) XML from a layouted LikeC4 view.
 * Preserves positions, hierarchy, colors, descriptions and technology so the diagram
 * can be opened and edited in draw.io with full compatibility.
 *
 * @param viewmodel - Layouted LikeC4 view model (from model.view(id))
 * @param options - Optional overrides for layout/colors (round-trip from comment blocks)
 * @returns Diagram name, id and content (for single or multi composition)
 */
function generateDiagramContent(
  viewmodel: DrawioViewModelLike,
  options?: GenerateDrawioOptions,
): { name: string; id: string; content: string } {
  const view = viewmodel.$view
  const { edges } = view
  const useCompressed = options?.compressed !== false

  const layout = computeDiagramLayout(viewmodel, options)
  const { sortedNodes, defaultParentId, rootId, canvasWidth, canvasHeight } = layout

  const nodeIds = new Map<NodeId, string>()
  // cellId stays below CONTAINER_TITLE_CELL_ID_START (10000); container title IDs use separate range
  let cellId = 2
  const getCellId = (nodeId: NodeId): string => {
    let id = nodeIds.get(nodeId)
    if (!id) {
      if (cellId >= CONTAINER_TITLE_CELL_ID_START) throw new Error('DrawIO cell ID range exhausted')
      id = String(cellId++)
      nodeIds.set(nodeId, id)
    }
    return id
  }

  const containerCells: string[] = []
  const vertexCells: string[] = []
  const edgeCells: string[] = []
  let containerTitleCellId = CONTAINER_TITLE_CELL_ID_START

  for (const node of sortedNodes) {
    const data = computeNodeCellExportData(
      node,
      layout,
      options,
      viewmodel,
      getCellId,
      containerTitleCellId,
    )
    const result = buildNodeCellXml(data)
    if (result.isContainer) {
      containerCells.push(result.vertexXml)
      if (result.titleCellXml) containerCells.push(result.titleCellXml)
      containerTitleCellId++
    } else {
      vertexCells.push(result.vertexXml)
    }
  }

  for (const edge of edges) {
    if (cellId >= CONTAINER_TITLE_CELL_ID_START) throw new Error('DrawIO cell ID range exhausted')
    const edgeId = String(cellId++)
    edgeCells.push(
      buildEdgeCellXml(edge, layout, options, viewmodel, getCellId, edgeId),
    )
  }

  const rootCellStyle = buildRootCellStyle(viewmodel, options)

  const allCells = [
    `<mxCell id="${defaultParentId}" value="" style="${rootCellStyle}" vertex="1" parent="${rootId}">
  <mxGeometry x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" as="geometry" />
</mxCell>`,
    ...containerCells,
    ...vertexCells,
    ...edgeCells,
  ].join('\n')

  const diagramName = (getViewTitle(view) ?? view.id).trim() || view.id
  const mxGraphModelXml =
    `<mxGraphModel dx="${MXGRAPH_DEFAULT_DX}" dy="${MXGRAPH_DEFAULT_DY}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${MXGRAPH_PAGE_WIDTH}" pageHeight="${MXGRAPH_PAGE_HEIGHT}" math="0" shadow="0">
      <root>
        <mxCell id="${rootId}" />
        ${allCells}
      </root>
    </mxGraphModel>`
  const content = useCompressed
    ? compressDrawioDiagramXml(mxGraphModelXml)
    : mxGraphModelXml
  return { name: diagramName, id: view.id, content }
}

/** Wrap one or more diagram contents in mxfile XML. */
function wrapInMxFile(
  diagrams: Array<{ name: string; id: string; content: string }>,
  modified?: string,
): string {
  const modifiedAttr = escapeXml(modified ?? new Date().toISOString())
  if (diagrams.length === 0) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="LikeC4" modified="${modifiedAttr}" agent="LikeC4" version="1.0" etag="" type="device">
</mxfile>
`
  }
  const pagesAttr = diagrams.length > 1 ? ` pages="${diagrams.length}"` : ''
  const diagramParts = diagrams.map(
    d =>
      `  <diagram name="${escapeXml(d.name)}" id="${DRAWIO_DIAGRAM_ID_PREFIX}${
        escapeXml(d.id)
      }">${d.content}</diagram>`,
  )
  return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="LikeC4" modified="${modifiedAttr}" agent="LikeC4" version="1.0" etag="" type="device"${pagesAttr}>
${diagramParts.join('\n')}
</mxfile>
`
}

/**
 * Generate a single DrawIO file from one view.
 *
 * @param viewmodel - Layouted LikeC4 view model (from model.view(id))
 * @param options - Optional overrides for layout/colors (round-trip from comment blocks); profile `leanix` adds bridge-managed metadata for LeanIX (see GenerateDrawioOptions).
 * @returns DrawIO .drawio XML string
 */
export function generateDrawio(
  viewmodel: DrawioViewModelLike,
  options?: GenerateDrawioOptions,
): string {
  return wrapInMxFile([generateDiagramContent(viewmodel, options)], options?.modified)
}

/**
 * Generate a single DrawIO file with multiple diagrams (tabs).
 * Each view becomes one tab in draw.io. Use this when exporting a project
 * so all views open in one file with one tab per view.
 *
 * @param viewmodels - Layouted view models (e.g. from model.views())
 * @param optionsByViewId - Optional per-view options (layout, compressed, profile leanix, etc.)
 * @param modified - Optional ISO timestamp for mxfile modified attribute (for deterministic output)
 * @returns DrawIO .drawio XML string with multiple <diagram> elements
 */
export function generateDrawioMulti(
  viewmodels: Array<DrawioViewModelLike>,
  optionsByViewId?: Record<string, GenerateDrawioOptions>,
  modified?: string,
): string {
  const diagrams = viewmodels.map(vm => generateDiagramContent(vm, optionsByViewId?.[vm.$view.id]))
  return wrapInMxFile(diagrams, modified)
}

/**
 * Build export options from .c4 source round-trip comment blocks (layout, strokes, waypoints).
 * Shared by CLI and playground so options are built in one place (DRY).
 *
 * @param viewId - View id for layoutOverride lookup.
 * @param roundtrip - Parsed round-trip data or null (caller may parse once for many views).
 * @param overrides - Optional overrides (e.g. compressed: false).
 * @returns GenerateDrawioOptions for this view.
 */
function buildOptionsFromRoundtrip(
  viewId: string,
  roundtrip: DrawioRoundtripData | null,
  overrides?: Partial<GenerateDrawioOptions>,
): GenerateDrawioOptions {
  const options: GenerateDrawioOptions = { compressed: false, ...overrides }
  if (!roundtrip) return options
  const layoutForView = roundtrip.layoutByView[viewId]?.nodes
  if (layoutForView != null) options.layoutOverride = layoutForView
  if (Object.keys(roundtrip.strokeColorByFqn).length > 0) {
    options.strokeColorByNodeId = roundtrip.strokeColorByFqn
  }
  if (Object.keys(roundtrip.strokeWidthByFqn).length > 0) {
    options.strokeWidthByNodeId = roundtrip.strokeWidthByFqn
  }
  if (Object.keys(roundtrip.edgeWaypoints).length > 0) {
    options.edgeWaypoints = roundtrip.edgeWaypoints
  }
  return options
}

/**
 * Build export options for one view from .c4 source (parses source once).
 *
 * @param viewId - View id for layoutOverride lookup.
 * @param sourceContent - Full .c4 source (e.g. joined workspace files).
 * @param overrides - Optional overrides (e.g. compressed: false).
 * @returns GenerateDrawioOptions for this view.
 */
export function buildDrawioExportOptionsFromSource(
  viewId: string,
  sourceContent: string | undefined,
  overrides?: Partial<GenerateDrawioOptions>,
): GenerateDrawioOptions {
  const roundtrip = sourceContent ? parseDrawioRoundtripComments(sourceContent) : null
  return buildOptionsFromRoundtrip(viewId, roundtrip, overrides)
}

/**
 * Build export options per view id from .c4 source (parses source once for all views).
 *
 * @param viewIds - View ids to build options for.
 * @param sourceContent - Full .c4 source (e.g. joined workspace files).
 * @param overrides - Optional overrides (e.g. compressed: false).
 * @returns Record of viewId → GenerateDrawioOptions.
 */
export function buildDrawioExportOptionsForViews(
  viewIds: string[],
  sourceContent: string | undefined,
  overrides?: Partial<GenerateDrawioOptions>,
): Record<string, GenerateDrawioOptions> {
  const roundtrip = sourceContent ? parseDrawioRoundtripComments(sourceContent) : null
  return Object.fromEntries(
    viewIds.map(viewId => [viewId, buildOptionsFromRoundtrip(viewId, roundtrip, overrides)]),
  )
}

/**
 * Generate a draw.io editor URL that opens the given drawio XML pre-loaded.
 * Uses the `#create=` fragment with compressed XML data.
 *
 * @param xml - A .drawio XML string (output of generateDrawio / generateDrawioMulti).
 * @returns URL string like "https://app.diagrams.net/#create=..."
 */
export function generateDrawioEditUrl(xml: string): string {
  const base64 = compressDrawioDiagramXml(xml)
  const createObj = JSON.stringify({ type: 'xml', compressed: true, data: base64 })
  return 'https://app.diagrams.net/#create=' + encodeURIComponent(createObj)
}
