export type DateSortOrder = 'newest' | 'oldest'

export const dateSortOptions: { value: DateSortOrder; label: string }[] = [
  { value: 'oldest', label: 'Oldest first (1 → 31)' },
  { value: 'newest', label: 'Newest first (31 → 1)' }
]

function toTime(value: unknown) {
  if (typeof value !== 'string' || !value) {
    return Number.NaN
  }

  return new Date(value).getTime()
}

// Sorts by `dateKey`; entries with a missing or invalid date always go last.
// Ties on the same day fall back to createdAt so the order stays stable.
export function sortByDate<T extends { createdAt?: string }>(
  rows: readonly T[],
  dateKey: keyof T,
  order: DateSortOrder
) {
  const direction = order === 'newest' ? -1 : 1

  return [...rows].sort((a, b) => {
    const aTime = toTime(a[dateKey])
    const bTime = toTime(b[dateKey])
    const aValid = !Number.isNaN(aTime)
    const bValid = !Number.isNaN(bTime)

    if (aValid !== bValid) {
      return aValid ? -1 : 1
    }

    if (aValid && bValid && aTime !== bTime) {
      return (aTime - bTime) * direction
    }

    const aCreated = toTime(a.createdAt)
    const bCreated = toTime(b.createdAt)
    if (Number.isNaN(aCreated) || Number.isNaN(bCreated)) {
      return 0
    }

    return (aCreated - bCreated) * direction
  })
}
