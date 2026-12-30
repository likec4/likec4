import { css } from '@likec4/styles/css'
import { HStack, VStack } from '@likec4/styles/jsx'
import { Button, ScrollAreaAutosize, ThemeIcon } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { useRef } from 'react'
import {
  type ErrorBoundaryProps,
  type FallbackProps,
  ErrorBoundary as ErrorBoundaryComponent,
} from 'react-error-boundary'

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  return (
    <dialog
      open
      ref={dialogRef}
      className={css({
        margin: '0',
        padding: '0',
        position: 'fixed',
        top: '5',
        left: '5',
        width: '[calc(100vw - ({spacing.5} * 2))]',
        height: 'max-content',
        maxHeight: '[calc(100vh - ({spacing.5} * 3))]',
        background: `surface.default`,
        rounded: 'sm',
        borderWidth: 'extra',
        borderColor: `border.default`,
        shadow: 'xl',
        outline: 'none',
        zIndex: 'toast',
        _backdrop: {
          cursor: 'zoom-out',
          backdropFilter: `[blur(18px)]`,
          bg: '[color-mix(in oklab, {colors.surface.backdrop} 60%, transparent)]',
        },
      })}
      onClick={e => {
        e.stopPropagation()
        if ((e.target as any)?.nodeName?.toUpperCase() === 'DIALOG') {
          dialogRef.current?.close()
          return
        }
      }}
      onClose={(e) => {
        e.stopPropagation()
        resetErrorBoundary()
      }}
    >
      <ErrorFallbackMessage error={error} resetErrorBoundary={resetErrorBoundary} />
    </dialog>
  )
}

const errorStyles = {
  icon: css({
    backgroundColor: 'status.danger.filled',
    color: 'status.danger.filled.text',
  }),
  title: css({
    textStyle: 'body',
  }),
  message: css({
    textStyle: 'body',
    color: 'status.danger.light.text',
    whiteSpace: 'pre-wrap',
    userSelect: 'all',
  }),
  hint: css({
    textStyle: 'caption',
  }),
}

export function ErrorFallbackMessage({ error, resetErrorBoundary }: FallbackProps) {
  const errorString = error instanceof Error ? error.message : 'Unknown error'
  return (
    <HStack p={'xl'} gap={'lg'} alignItems={'flex-start'} flexWrap={'nowrap'}>
      <ThemeIcon size={'md'} radius={'xl'} className={errorStyles.icon}>
        <IconX style={{ width: 20, height: 20 }} />
      </ThemeIcon>
      <VStack flex={'1'}>
        <div className={errorStyles.title}>
          Oops, something went wrong
        </div>
        <ScrollAreaAutosize maw={'100%'} mah={400} type="auto">
          <div className={errorStyles.message}>
            {errorString}
          </div>
        </ScrollAreaAutosize>
        <HStack gap={'md'} mt="md">
          <Button size="sm" variant="default" onClick={() => resetErrorBoundary()}>Reset</Button>
          <div className={errorStyles.hint}>
            See console for more details and report the issue if it persists.
          </div>
        </HStack>
      </VStack>
    </HStack>
  )
}

export function ErrorBoundary(
  {
    variant = 'dialog',
    // React 19 passes `ref` in props. Motion's popLayout exit treats that ref as
    // a DOM node. The boundary underneath is a class component, so forwarding
    // the ref would hand Motion the class instance and closing the overlay throws.
    ref: _ref,
    ...props
  }: Pick<ErrorBoundaryProps, 'onReset' | 'onError' | 'children'> & {
    /** @default 'dialog' */
    variant?: 'dialog' | 'message'
    ref?: unknown
  },
) {
  return (
    <ErrorBoundaryComponent
      FallbackComponent={variant === 'dialog' ? ErrorFallback : ErrorFallbackMessage}
      onError={(err, info) => {
        console.error(err, info)
      }}
      {...props} />
  )
}
