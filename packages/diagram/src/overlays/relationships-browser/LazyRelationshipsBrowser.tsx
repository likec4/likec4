import { type ComponentProps, lazy, Suspense } from 'react'

const RelationshipsBrowser = /* @__PURE__ */ lazy(async () => {
  const { RelationshipsBrowser } = await import('./RelationshipsBrowser')
  return { default: RelationshipsBrowser }
})

/**
 * {@link RelationshipsBrowser}, loaded on first use: its layout brings dagre and the text measurement
 */
export function LazyRelationshipsBrowser(props: ComponentProps<typeof RelationshipsBrowser>) {
  return (
    <Suspense fallback={null}>
      <RelationshipsBrowser {...props} />
    </Suspense>
  )
}
