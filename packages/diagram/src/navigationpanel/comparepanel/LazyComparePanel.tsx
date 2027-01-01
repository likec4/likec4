import { lazy, Suspense } from 'react'

const ComparePanel = /* @__PURE__ */ lazy(async () => {
  const { ComparePanel } = await import('./ComparePanel')
  return { default: ComparePanel }
})

/**
 * {@link ComparePanel}, loaded on first use: it is shown only while comparing layouts
 */
export function LazyComparePanel() {
  return (
    <Suspense fallback={null}>
      <ComparePanel />
    </Suspense>
  )
}
