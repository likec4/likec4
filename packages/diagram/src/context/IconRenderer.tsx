// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ElementShape } from '@likec4/core'
import type { ElementIconRenderer, ElementIconRendererProps } from '../LikeC4Diagram.props'
import { cx } from '@likec4/styles/css'
import {
  type IconProps,
  IconBrowser,
  IconCylinder,
  IconDeviceMobile,
  IconFileText,
  IconRectangularPrism,
  IconReorder,
  IconRobot,
  IconUser,
} from '@tabler/icons-react'
import {
  type CSSProperties,
  type ForwardRefExoticComponent,
  type PropsWithChildren,
  type ReactNode,
  type RefAttributes,
  createContext,
  use,
} from 'react'

const IconRendererContext = createContext<ElementIconRenderer | null>(null)

/**
 * Provider for custom element icon renderers
 *
 * @example
 * ```tsx
 * const MyIconRenderer: ElementIconRenderer = ({ node }) => {
 *   return <div>{node.title}</div>
 * }
 *
 * <IconRendererProvider value={MyIconRenderer}>
 *   <LikeC4Diagram />
 * </IconRendererProvider>
 * ```
 */
export function IconRendererProvider({
  value,
  children,
}: PropsWithChildren<{ value: ElementIconRenderer | null }>) {
  if (!value) {
    return <>{children}</>
  }
  const outerScope = use(IconRendererContext)
  if (outerScope) {
    const _value = value
    // Chain the renderers: outerScope -> _value
    value = (props: ElementIconRendererProps) => {
      return _value(props) ?? outerScope(props)
    }
  }
  return (
    <IconRendererContext.Provider value={value}>
      {children}
    </IconRendererContext.Provider>
  )
}

export function IconRenderer({
  element,
  className,
  style,
}: {
  element?: {
    id: string
    title: string
    icon?: string | null | undefined
  }
  className?: string | undefined
  style?: CSSProperties | undefined
}): ReactNode {
  const RenderIcon = use(IconRendererContext)
  if (!element || !element.icon || element.icon === 'none') {
    return null
  }
  let icon: ReactNode
  switch (true) {
    case element.icon.startsWith('data:image/svg+xml'):
      icon = <SvgDataUrlIcon dataUrl={element.icon} alt={element.title} />
      break
    case element.icon.startsWith('http://'):
    case element.icon.startsWith('https://'):
    case element.icon.startsWith('data:image'):
      icon = <img src={element.icon} alt={element.title} />
      break
    case !!RenderIcon:
      // An element, not a call: the host may give a `memo` component, or one with hooks
      icon = <RenderIcon node={element} />
      break
    default:
      icon = DefaultIconRenderer({ node: element })
      break
  }

  if (!icon) {
    return null
  }
  return (
    <div
      className={cx(
        className,
        'likec4-element-icon',
      )}
      data-likec4-icon={element.icon}
      style={style}
    >
      {icon}
    </div>
  )
}

const ShapeIcons = {
  browser: IconBrowser,
  cylinder: IconCylinder,
  mobile: IconDeviceMobile,
  person: IconUser,
  queue: IconReorder,
  rectangle: IconRectangularPrism,
  storage: IconCylinder,
  bucket: IconCylinder,
  document: IconFileText,
  component: IconRectangularPrism,
  agent: IconRobot,
} as const satisfies {
  [key in ElementShape]: ForwardRefExoticComponent<
    IconProps & RefAttributes<SVGSVGElement>
  >
}

export function IconOrShapeRenderer({
  element,
  className,
  style,
}: {
  element: {
    id: string
    title: string
    shape: ElementShape
    icon?: string | null | undefined
  }
  className?: string
  style?: CSSProperties | undefined
}) {
  const icon = IconRenderer({ element, className, style })
  if (icon) {
    return <>{icon}</>
  }
  const ShapeIcon = ShapeIcons[element.shape]
  return (
    <div
      className={cx(
        className,
        'likec4-shape-icon',
      )}
      data-likec4-shape={element.shape}
      style={style}
    >
      <ShapeIcon />
    </div>
  )
}

function SvgDataUrlIcon({ dataUrl, alt }: { dataUrl: string; alt?: string }) {
  const shouldUseMask = hasCurrentColorReference(dataUrl)

  if (!shouldUseMask) {
    return <img src={dataUrl} alt={alt} />
  }

  const maskUrl = `url(${JSON.stringify(dataUrl)})`
  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt}
      style={{
        display: 'inline-block',
        width: '100%',
        height: '100%',
        backgroundColor: 'currentColor',
        maskImage: maskUrl,
        maskRepeat: 'no-repeat',
        maskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskImage: maskUrl,
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        WebkitMaskSize: 'contain',
      }}
    />
  )
}

function hasCurrentColorReference(dataUrl: string): boolean {
  return /currentcolor/i.test(decodeSvgDataUrl(dataUrl) ?? '')
}

function decodeSvgDataUrl(dataUrl: string): string | null {
  if (!dataUrl.startsWith('data:image/svg+xml')) {
    return null
  }

  try {
    const comma = dataUrl.indexOf(',')
    if (comma === -1) {
      return null
    }

    const payload = dataUrl.slice(comma + 1)
    if (dataUrl.slice(0, comma).endsWith(';base64')) {
      return new TextDecoder().decode(Uint8Array.from(atob(payload), c => c.charCodeAt(0)))
    }

    try {
      return decodeURIComponent(payload)
    } catch {
      return payload
    }
  } catch {
    return null
  }
}

const iconUrl = (group: string, name: string) =>
  `https://icons.like-c4.dev/${encodeURIComponent(group)}/${encodeURIComponent(name)}.svg`

function MaskedIcon({
  name,
  group,
  ...props
}: Omit<ElementIconRendererProps, 'node'> & { name: string; group: 'bootstrap' | 'md' }) {
  const url = iconUrl(group, name)
  const style = {
    display: 'inline-block',
    width: '100%',
    height: '100%',
    backgroundColor: 'currentColor',
    maskImage: `url("${url}")`,
    maskRepeat: 'no-repeat',
    maskPosition: 'center',
    maskSize: 'contain',
    WebkitMaskImage: `url("${url}")`,
    WebkitMaskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    WebkitMaskSize: 'contain',
  } satisfies CSSProperties
  return <span {...props} aria-hidden="true" style={style} />
}

export function DefaultIconRenderer({ node, ...props }: ElementIconRendererProps) {
  if (!node.icon || node.icon === 'none') {
    return null
  }
  const [group, name, ...rest] = node.icon.split(':') as [string, string, ...string[]]
  if (!group || !name || rest.length > 0) {
    return null
  }

  if (group === 'bootstrap' || group === 'md') {
    return <MaskedIcon {...props} name={name} group={group} />
  }

  return <img {...props} src={iconUrl(group, name)} />
}
