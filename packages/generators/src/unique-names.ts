/**
 * Names for the given ids. Different ids can end up with the same name,
 * e.g. `payment.gateway` and `payment-gateway`: a taken name gets a numeric suffix.
 */
export function uniqueNames<Id extends string>(ids: Iterable<Id>, toName: (id: Id) => string): Map<Id, string> {
  const names = new Map<Id, string>()
  const usedNames = new Set<string>()
  for (const id of ids) {
    const baseName = toName(id)
    let name = baseName
    for (let i = 2; usedNames.has(name); i++) {
      name = `${baseName}${i}`
    }
    usedNames.add(name)
    names.set(id, name)
  }
  return names
}
