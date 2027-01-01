import { type ComponentProps, lazy, Suspense } from 'react'

const ElementDetails = /* @__PURE__ */ lazy(async () => {
  const { ElementDetails } = await import('./ElementDetails')
  return { default: ElementDetails }
})

/**
 * {@link ElementDetails}, loaded on first use: the card brings the resizable panels and the relationships browser
 */
export function LazyElementDetails(props: ComponentProps<typeof ElementDetails>) {
  return (
    <Suspense fallback={null}>
      <ElementDetails {...props} />
    </Suspense>
  )
}
