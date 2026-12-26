import type { Link } from '@likec4/core'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { useClipboard } from '@mantine/hooks'
import { IconBrandGithub, IconCheck, IconCopy, IconLink } from '@tabler/icons-react'

const GITHUB_PREFIX = 'https://github.com/'

/** A relative url resolves against the page, like the browser does when it opens it */
function absoluteUrl(url: string): string {
  return url.includes('://') ? url : new URL(url, window.location.href).toString()
}

/**
 * A link of an element or a view: a bordered button that opens it in a new browser tab,
 * with a second button that copies its address
 */
export function LinkButton({ link }: { link: Link }) {
  const url = absoluteUrl(link.url)
  const isGithub = url.startsWith(GITHUB_PREFIX)
  // without a title, the address without what every address starts with
  const label = link.title ??
    (isGithub ? url.slice(GITHUB_PREFIX.length) : link.url.replace(/^https?:\/\/(www\.)?/, ''))

  const { copy, copied } = useClipboard({
    timeout: 1500,
  })

  const onCopy = (e: React.MouseEvent) => {
    e.preventDefault()
    copy(url)
  }

  const Icon = isGithub ? IconBrandGithub : IconLink

  return (
    <Chip>
      <ChipAnchor
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
        data-copied={copied || undefined}>
        <Icon size={14} stroke={1.5} aria-hidden="true" />
        {/* a title wraps to two lines, an address stays on one: broken, it reads as two */}
        {link.title
          ? <styled.span lineClamp={2} overflowWrap="anywhere">{label}</styled.span>
          : <styled.span truncate>{label}</styled.span>}
      </ChipAnchor>
      <ChipCopy
        type="button"
        aria-label={copied ? 'Copied' : `Copy the address of ${label}`}
        title={copied ? 'Copied' : 'Copy the address'}
        data-copied={copied || undefined}
        onClick={onCopy}
      >
        {copied ? <IconCheck size={14} stroke={2} /> : <IconCopy size={14} stroke={1.5} />}
      </ChipCopy>
    </Chip>
  )
}

const copied = css.raw({
  backgroundColor: 'status.success.light!',
  color: 'status.success.light.text!',
})

/** The frame of both buttons: a border, so it reads as a control, not as text */
const Chip = styled('span', {
  base: {
    display: 'inline-flex',
    alignItems: 'stretch',
    maxWidth: '100%',
    minHeight: '[28px]',
    border: 'default',
    borderRadius: 'sm',
    backgroundColor: 'surface.sunken',
    overflow: 'hidden',
  },
})

const ChipAnchor = styled('a', {
  base: {
    textStyle: 'control',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    minWidth: '0',
    paddingInline: '2',
    paddingBlock: '1',
    color: 'control.text',
    textDecoration: 'none',
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: 'outline', outlineOffset: '-0.5' },
    '& > svg': { flex: 'none', color: 'text.dimmed' },
    '&[data-copied]': copied,
    '&[data-copied] > svg': { color: 'inherit' },
  },
})

const ChipCopy = styled('button', {
  base: unstyledButton.raw({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    width: '[28px]',
    borderInlineStart: 'default',
    color: 'text.dimmed',
    cursor: 'pointer',
    _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
    _focusVisible: { outline: 'outline', outlineOffset: '-0.5' },
    '&[data-copied]': {
      ...copied,
      borderInlineStartColor: 'transparent',
    },
  }),
})
