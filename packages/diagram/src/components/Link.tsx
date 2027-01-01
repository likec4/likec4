import type { Link as LinkData } from '@likec4/core'
import { css, cx } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { type BadgeProps, ActionIcon, Badge, CopyButton } from '@mantine/core'
import { IconCheck, IconCopy } from '@tabler/icons-react'
import { forwardRef } from 'react'
import { GithubIcon } from './GithubIcon'

const GITHUB_PREFIX = 'https://github.com/'

export const Link = forwardRef<HTMLDivElement, Omit<BadgeProps, 'children' | 'classNames'> & { value: LinkData }>(
  ({ value, className, ...props }, ref) => {
    // If the url is already a full url, use it as is.
    // Otherwise, it's a relative url and we need to make it absolute.
    const url = value.url.includes('://') ? value.url : new window.URL(value.url, window.location.href).toString()
    let isGithub = url.startsWith(GITHUB_PREFIX)

    return (
      <Badge
        ref={ref}
        variant="default"
        radius="sm"
        size="sm"
        tt="none"
        leftSection={null}
        rightSection={
          <CopyButton value={url} timeout={1500}>
            {({ copy, copied }) => (
              <ActionIcon
                className={css({
                  opacity: copied ? '1' : '0.45',
                  transition: 'fast',
                  color: 'text.dimmed',
                  _hover: {
                    opacity: '1',
                    color: 'text',
                  },
                  '&:is([data-active="true"])': {
                    color: 'status.success.light.text',
                    backgroundColor: 'status.success.light',
                  },
                })}
                tabIndex={-1}
                size={'20'}
                variant="transparent"
                data-active={copied}
                onClick={e => {
                  e.stopPropagation()
                  e.preventDefault()
                  copy()
                }}
              >
                {copied ? <IconCheck /> : <IconCopy stroke={2.5} />}
              </ActionIcon>
            )}
          </CopyButton>
        }
        {...props}
        className={cx(className, 'group')}
        classNames={{
          root: css({
            flexWrap: 'nowrap',
            minHeight: '[24px]',
            maxWidth: '[500px]',
            userSelect: 'all',
            pr: '0',
            backgroundColor: {
              base: 'transparent',
              _hover: 'control.hover',
            },
          }),
          section: css({
            '&:is([data-position="left"])': {
              color: 'text.dimmed',
              userSelect: 'none',
              pointerEvents: 'none',
              _groupHover: {
                color: '[var(--badge-color)]',
                opacity: '0.7',
              },
            },
          }),
        }}
      >
        <styled.a
          href={url}
          target="_blank"
          data-likec4-local-link={value.sourcePath ? value.url : undefined}
          data-likec4-local-source={value.sourcePath}
          data-likec4-local-project={value.sourceProjectId}
          style={{
            color: 'var(--badge-color)',
            cursor: 'pointer',
          }}
          css={{
            transition: 'fast',
            opacity: {
              base: '0.7',
              _hover: '1',
            },
            textDecoration: {
              base: 'none',
              _hover: 'underline',
            },
          }}>
          {!value.title && isGithub && (
            <GithubIcon
              height="12"
              width="12"
              style={{ verticalAlign: 'middle', marginRight: '4px' }} />
          )}
          {value.title ?? (isGithub ? url.replace(GITHUB_PREFIX, '') : url)}
        </styled.a>
      </Badge>
    )
  },
)
