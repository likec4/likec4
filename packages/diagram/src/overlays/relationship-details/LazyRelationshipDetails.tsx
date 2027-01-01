import { type ComponentProps, lazy, Suspense } from 'react'

const RelationshipDetails = /* @__PURE__ */ lazy(async () => {
  const { RelationshipDetails } = await import('./RelationshipDetails')
  return { default: RelationshipDetails }
})

/**
 * {@link RelationshipDetails}, loaded on first use: its layout brings dagre and the text measurement
 */
export function LazyRelationshipDetails(props: ComponentProps<typeof RelationshipDetails>) {
  return (
    <Suspense fallback={null}>
      <RelationshipDetails {...props} />
    </Suspense>
  )
}
