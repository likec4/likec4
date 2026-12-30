// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { defineGlobalStyles } from '@pandacss/dev'
import { keys, mapToObj } from 'remeda'
import { __v, vars } from './const.ts'
import { defaultTheme } from './defaults/index.ts'
import { alpha } from './helpers.ts'

const sizeConditions = {
  ...mapToObj(keys(defaultTheme.textSizes), (size) =>
    [
      `:where([data-likec4-text-size='${size}'])`,
      {
        [vars.textsize]: `{fontSizes.likec4.${size}}`,
      },
    ] satisfies [string, Record<string, string>]),
  ...mapToObj(keys(defaultTheme.spacing), (size) =>
    [
      `:where([data-likec4-spacing='${size}'])`,
      {
        [vars.spacing]: `{spacing.likec4.${size}}`,
      },
    ] satisfies [string, Record<string, string>]),
}

export const globalCss = defineGlobalStyles({
  // '@supports ((hanging-punctuation: first) and (font: -apple-system-body) and (-webkit-appearance: none))': {
  //   // TODO: this workaround disables animations in Safari (to improve performance)
  //   ['--likec4-safari-animation-hook']: '/*-*/ /*-*/',
  // },
  ...sizeConditions,
  '.likec4-shadow-root': {
    display: 'contents',
    color: 'var(--colors-text)',
    '& dialog': {
      color: 'var(--colors-text)',
    },
  },

  '.likec4-edge-label-container': {
    top: 0,
    left: 0,
    position: 'absolute',
    width: 'auto',
    height: 'auto',
    display: {
      _smallZoom: 'none',
    },
    zIndex: '{zIndex.diagram.edge.label}',
  },
  // Constrain edge label width in the relationship-details overlay,
  // where edges lack labelBBox data. Text and technology lines are
  // clamped to one line each via the rules below.
  // In the main diagram, inline maxWidth from labelBBox (or the
  // caller's style prop) overrides this CSS rule on the inner div.
  ':where(.likec4-relationship-details) .likec4-edge-label-container > :first-child': {
    maxWidth: '350px',
  },
  '.likec4-relationship-details :is(.likec4-edge-label__text, .likec4-edge-label__technology)': {
    display: '-webkit-box!',
    WebkitBoxOrient: 'vertical!',
    WebkitLineClamp: '1!',
    overflow: 'hidden!',
  },

  // Canvas vignette is opt-in: the host app marks any ancestor of the diagram with `data-likec4-vignette`.
  // Embedded diagrams (shadow root) and transparent backgrounds never get it.
  ':where([data-likec4-vignette]) .likec4-root .react-flow__background': {
    backgroundImage: '{gradients.canvas.vignette}',
  },
  // solid canvas renders no background layer: the flow itself carries the vignette
  ':where([data-likec4-vignette]) .likec4-root .react-flow:not(.bg-transparent):not(:has(.react-flow__background))': {
    backgroundImage: '{gradients.canvas.vignette}',
  },

  '.likec4-root': {
    overflow: 'hidden',
    position: 'relative',
    padding: 0,
    margin: 0,
    width: '100%',
    height: '100%',
    border: '0px solid transparent',
    background: 'transparent',
    containerName: 'likec4-root',
    containerType: 'size',
    _print: {
      '& .react-flow__background': {
        display: 'none',
      },
      '& .react-flow': {
        background: 'transparent !important',
        '--xy-background-color': 'transparent !important',
      },
      '& *': {
        colorAdjust: 'exact!',
        printColorAdjust: 'exact!',
      },
    },

    '& .noselect *': {
      userSelect: 'none',
    },

    '& .mantine-ActionIcon-icon .tabler-icon': {
      width: '75%',
      height: '75%',
    },

    '& .react-flow': {
      '--xy-background-color': 'var(--colors-diagram-background)',
      '--xy-background-pattern-color': 'var(--colors-diagram-background-pattern)',
      // zoom and fit buttons (React Flow controls) on a panel, as the other panels
      '--xy-controls-button-color': 'var(--colors-text-dimmed)',
      '--xy-controls-button-color-hover': 'var(--colors-text-default)',
      '--xy-controls-button-border-color': 'transparent',
      '--xy-controls-button-background-color': 'transparent',
      '--xy-controls-button-background-color-hover': 'var(--colors-surface-hover)',
      // xyflow's styles come in a later layer: its shadow and button sizes stay its own, set through its variables
      '--xy-controls-box-shadow': 'var(--shadows-panel)',
      '& .react-flow__controls': {
        layerStyle: 'surface.panel',
        gap: '0.5',
        padding: '1',
      },
      '& .react-flow__controls-button': {
        borderRadius: 'sm',
      },
      '&:is(.not-initialized)': {
        opacity: 0,
      },
      '&:is(.bg-transparent)': {
        background: 'transparent !important',
        '--xy-background-color': 'transparent !important',
        '--xy-background-pattern-color': 'transparent !important',
        '& .react-flow__background': {
          backgroundImage: 'none',
        },
      },
      '& .react-flow__pane': {
        userSelect: 'none',
      },
      '& :is(.react-flow__nodes, .react-flow__edges, .react-flow__edgelabel-renderer, .likec4-edge-label-layer, .react-flow__viewport-portal)':
        {
          display: 'contents',
        },
      // Without its own layer all visible elements are painted again on every frame of pan and zoom.
      // It is faster only when there are many of them, so not when the diagram is zoomed in.
      // Do not add `will-change` to elements inside: each would get a layer too.
      '&:is([data-likec4-large-graph][data-likec4-zoom-small]) .react-flow__viewport': {
        willChange: 'transform',
        _print: {
          willChange: 'auto',
        },
      },
      '& .react-flow__node.draggable:has(.likec4-compound-node)': {
        cursor: 'default',
      },

      '& .likec4-node-handle-center': {
        top: '50%!',
        left: '50%!',
        right: 'unset!',
        bottom: 'unset!',
        visibility: 'hidden!',
        width: '5px!',
        height: '5px!',
        transform: 'translate(-50%, -50%)!',
      },
    },
    '& :where(.react-flow__node, .react-flow__edge):has([data-likec4-dimmed])': {
      opacity: 0.25,
    },
    '& .likec4-edge-label-container:is([data-likec4-dimmed])': {
      opacity: 0.25,
    },

    // Compare views (model diffs) and removal impact views
    '& .react-flow__node.likec4-diff': {
      outlineWidth: '3px',
      outlineStyle: 'solid',
      outlineColor: 'var(--likec4-diff-color)',
      outlineOffset: '4px',
      borderRadius: '6px',
    },
    '& .react-flow__node.likec4-diff-added': {
      '--likec4-diff-color': 'var(--colors-likec4-diff-added)',
      boxShadow: '0 0 0 10px color-mix(in srgb, var(--likec4-diff-color) 22%, transparent)',
    },
    '& .react-flow__node.likec4-diff-modified': {
      '--likec4-diff-color': 'var(--colors-likec4-diff-modified)',
      outlineStyle: 'dashed',
    },
    '& .react-flow__node.likec4-diff-orphan': {
      '--likec4-diff-color': 'var(--colors-likec4-diff-orphan)',
      outlineStyle: 'dotted',
    },
    '& .react-flow__node.likec4-diff-removed': {
      '--likec4-diff-color': 'var(--colors-likec4-diff-removed)',
      outlineStyle: 'dashed',
      opacity: 0.45,
      filter: 'grayscale(70%)',
      // dimmed as the others are
      '&:has([data-likec4-dimmed])': {
        opacity: 0.25,
      },
    },
    // Edge containers inside the edge redefine the stroke variable, so it is set on descendants too
    '& .react-flow__edge.likec4-diff-added *': {
      '--xy-edge-stroke': 'var(--colors-likec4-diff-added)',
      '--xy-edge-stroke-width': 4,
    },
    '& .react-flow__edge.likec4-diff-modified *': {
      '--xy-edge-stroke': 'var(--colors-likec4-diff-modified)',
    },
    '& .react-flow__edge.likec4-diff-removed *': {
      '--xy-edge-stroke': 'var(--colors-likec4-diff-removed)',
    },
    '& .react-flow__edge.likec4-diff-removed': {
      opacity: 0.55,
      '&:has([data-likec4-dimmed])': {
        opacity: 0.25,
      },
      '& .react-flow__edge-path': {
        strokeDasharray: '6 6',
      },
    },

    '& :where(.react-flow__edge, .likec4-edge-container, .likec4-edge-label-container)': {
      '--xy-edge-stroke-width': 3,
      '--xy-edge-stroke': __v('palette.relationStroke'),
      '--xy-edge-stroke-selected': __v('palette.relationStrokeSelected'),
      '--xy-edge-label-color': {
        base: __v('palette.relationLabel'),
        _light: `oklch(from ${__v('palette.relationLabel')} calc(l + 0.1) c h)`,
      },
      '--xy-edge-label-background-color': {
        base: alpha(__v('palette.relationLabelBg'), 85),
        _light: alpha(__v('palette.relationLabelBg'), 65),
      },

      '&:is([data-likec4-hovered="true"], [data-edge-active="true"])': {
        '--xy-edge-stroke-width': 4,
        '--xy-edge-stroke': __v('palette.relationStrokeSelected'),
      },
    },

    '&:is([data-likec4-reduced-graphics="true"]) .hide-on-reduced-graphics': {
      display: 'none!',
    },

    '&:not([data-likec4-reduced-graphics="true"])': {
      '& :where(.react-flow__node, .react-flow__edge):has([data-likec4-dimmed])': {
        filter: 'grayscale(85%)',
      },
      '& :where(.react-flow__node, .react-flow__edge):has([data-likec4-dimmed="true"])': {
        transitionProperty: 'opacity, filter',
        transitionTimingFunction: 'cubic-bezier(0.50, 0, 0.2, 1)',
        transitionDuration: '400ms',
      },
      '& .likec4-edge-label-container:is([data-likec4-dimmed])': {
        filter: 'grayscale(85%)',
      },
      '& .likec4-edge-label-container:is([data-likec4-dimmed="true"])': {
        transitionProperty: 'opacity, filter',
        transitionTimingFunction: 'cubic-bezier(0.50, 0, 0.2, 1)',
        transitionDuration: '400ms',
      },
      '& :where(.likec4-edge-label-layer) > *': {
        mixBlendMode: {
          base: 'luminosity',
          _light: 'hard-light',
          _print: 'normal!',
        },
      },
      '& :where(.react-flow__edges) > svg': {
        mixBlendMode: {
          base: 'multiply',
          _dark: 'plus-lighter',
          _print: 'normal!',
        },
      },
      '&:has(.react-flow__node-seq-subflow) :where(.react-flow__edges > svg)': {
        mixBlendMode: {
          _light: 'color-burn',
        },
      },
      '& .react-flow__node-seq-subflow': {
        mixBlendMode: {
          _dark: 'screen',
          _light: 'color-burn',
          _print: 'normal!',
        },
      },
    },
  },

  ':where(.likec4-static-view, .relationships-browser, .likec4-relationship-details) .react-flow .react-flow__attribution':
    {
      display: 'none',
    },
})
