import type { Account } from '~/types/finance'

const LEGACY_STORAGE_KEY = 'sharkhal-bari:active-account'
const SELECTION_STORAGE_KEY = 'sharkhal-bari:selected-accounts'

export type AccountSelectionMode = 'all' | 'custom'

type StoredSelection =
  | { mode: 'all' }
  | { mode: 'custom'; ids: string[] }

function normalizeIds(ids: readonly string[]) {
  return Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0)))
}

export function useActiveAccount() {
  const { items: accounts } = useAccounts()

  const selectionMode = useState<AccountSelectionMode>('account-selection-mode', () => 'custom')
  const customAccountIds = useState<string[]>('account-selection-ids', () => [])
  const hydrated = useState('active-account-hydrated', () => false)
  const userCleared = useState('account-selection-user-cleared', () => false)

  function persist() {
    if (import.meta.server) {
      return
    }

    try {
      if (selectionMode.value === 'all') {
        const payload: StoredSelection = { mode: 'all' }
        window.localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(payload))
        window.localStorage.removeItem(LEGACY_STORAGE_KEY)
        return
      }

      const ids = normalizeIds(customAccountIds.value)
      const payload: StoredSelection = { mode: 'custom', ids }
      window.localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(payload))

      if (ids.length === 1 && ids[0]) {
        window.localStorage.setItem(LEGACY_STORAGE_KEY, ids[0])
      } else {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY)
      }
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions).
    }
  }

  function hydrateFromStorage() {
    if (hydrated.value || import.meta.server) {
      return
    }

    hydrated.value = true

    try {
      const raw = window.localStorage.getItem(SELECTION_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredSelection> | null
        if (parsed?.mode === 'all') {
          selectionMode.value = 'all'
          customAccountIds.value = []
          return
        }

        if (parsed?.mode === 'custom' && Array.isArray(parsed.ids)) {
          selectionMode.value = 'custom'
          customAccountIds.value = normalizeIds(parsed.ids)
          return
        }
      }

      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY)
      if (legacy) {
        selectionMode.value = 'custom'
        customAccountIds.value = [legacy]
      }
    } catch {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY)
      if (legacy) {
        selectionMode.value = 'custom'
        customAccountIds.value = [legacy]
      }
    }
  }

  const selectedAccountIds = computed<string[]>(() => {
    if (selectionMode.value === 'all') {
      return accounts.value.map((account) => account.id)
    }

    if (accounts.value.length > 0) {
      const selectedSet = new Set(customAccountIds.value)
      return accounts.value
        .filter((account) => selectedSet.has(account.id))
        .map((account) => account.id)
    }

    return normalizeIds(customAccountIds.value)
  })

  const selectedAccounts = computed<Account[]>(() => {
    const selectedSet = new Set(selectedAccountIds.value)
    return accounts.value.filter((account) => selectedSet.has(account.id))
  })

  const activeAccountId = computed<string | null>(() =>
    selectedAccountIds.value.length === 1 ? (selectedAccountIds.value[0] ?? null) : null
  )

  const activeAccount = computed<Account | null>(() => {
    if (!activeAccountId.value) {
      return null
    }

    return accounts.value.find((account) => account.id === activeAccountId.value) ?? null
  })

  const isAllSelected = computed<boolean>(() =>
    accounts.value.length > 0 &&
    (selectionMode.value === 'all' || selectedAccountIds.value.length === accounts.value.length)
  )

  const isPartiallySelected = computed<boolean>(() =>
    accounts.value.length > 0 &&
    selectedAccountIds.value.length > 0 &&
    !isAllSelected.value
  )

  const isMultiAccount = computed<boolean>(() => selectedAccountIds.value.length > 1)
  const hasSelection = computed<boolean>(() => selectedAccountIds.value.length > 0)

  const accountLabelById = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const account of accounts.value) {
      map[account.id] = account.label
    }
    return map
  })

  function getAccountLabel(accountId?: string | null) {
    if (!accountId) {
      return ''
    }

    return accountLabelById.value[accountId] ?? ''
  }

  const selectionLabel = computed<string>(() => {
    if (selectedAccounts.value.length === 0) {
      return 'Select account'
    }

    if (selectedAccounts.value.length === 1) {
      return selectedAccounts.value[0]?.label ?? 'Select account'
    }

    if (isAllSelected.value) {
      return `All accounts (${selectedAccounts.value.length})`
    }

    return `${selectedAccounts.value.length} accounts`
  })

  const eyebrowLabel = computed<string>(() => {
    if (selectedAccounts.value.length === 0) {
      return 'No account selected'
    }

    if (selectedAccounts.value.length === 1) {
      return `Account · ${selectedAccounts.value[0]?.label ?? ''}`
    }

    const labels = selectedAccounts.value.map((account) => account.label)
    const detail = labels.length <= 3 ? labels.join(', ') : `${labels.length} cycles`

    if (isAllSelected.value) {
      return `All accounts · ${detail}`
    }

    return `Accounts · ${detail}`
  })

  function setActiveAccount(id: string | null) {
    selectionMode.value = 'custom'
    customAccountIds.value = id ? [id] : []
    userCleared.value = !id
    hydrated.value = true
    persist()
  }

  function setSelectedAccounts(ids: string[]) {
    const unique = normalizeIds(ids)
    selectionMode.value = 'custom'
    customAccountIds.value = unique
    userCleared.value = unique.length === 0
    hydrated.value = true
    persist()
  }

  function selectAllAccounts() {
    selectionMode.value = 'all'
    customAccountIds.value = []
    userCleared.value = false
    hydrated.value = true
    persist()
  }

  function toggleAllAccounts() {
    if (isAllSelected.value) {
      setSelectedAccounts([])
    } else {
      selectAllAccounts()
    }
  }

  function toggleAccount(id: string) {
    if (!id) {
      return
    }

    if (selectionMode.value === 'all') {
      const remaining = accounts.value
        .map((account) => account.id)
        .filter((accountId) => accountId !== id)
      setSelectedAccounts(remaining)
      return
    }

    const current = accounts.value.length > 0 ? selectedAccountIds.value : customAccountIds.value
    const next = current.includes(id)
      ? current.filter((accountId) => accountId !== id)
      : [...current, id]

    setSelectedAccounts(next)
  }

  function isAccountSelected(id: string) {
    if (!id) {
      return false
    }

    if (selectionMode.value === 'all') {
      return true
    }

    return selectedAccountIds.value.includes(id)
  }

  function ensureDefaultSelection() {
    if (accounts.value.length === 0) {
      return
    }

    if (selectionMode.value === 'all') {
      return
    }

    const validIds = selectedAccountIds.value
    if (validIds.length > 0) {
      // Prune any stale IDs that no longer exist in accounts.
      if (validIds.length !== customAccountIds.value.length) {
        customAccountIds.value = validIds
        persist()
      }
      return
    }

    if (userCleared.value) {
      return
    }

    const fallback = accounts.value.find((account) => account.isActive) ?? accounts.value[0]
    if (fallback) {
      setActiveAccount(fallback.id)
    }
  }

  function removeDeletedAccount(id: string) {
    if (selectionMode.value === 'all') {
      return
    }

    if (customAccountIds.value.includes(id)) {
      const remaining = customAccountIds.value.filter((accountId) => accountId !== id)
      setSelectedAccounts(remaining)
    }
  }

  function getDefaultWriteAccountId() {
    if (activeAccountId.value) {
      return activeAccountId.value
    }

    const preferredSelected =
      selectedAccounts.value.find((account) => account.isActive) ??
      selectedAccounts.value[0]

    if (preferredSelected) {
      return preferredSelected.id
    }

    const fallback = accounts.value.find((account) => account.isActive) ?? accounts.value[0]
    return fallback?.id ?? null
  }

  hydrateFromStorage()

  return {
    selectionMode,
    selectedAccountIds,
    selectedAccounts,
    activeAccountId,
    activeAccount,
    isAllSelected,
    isPartiallySelected,
    isMultiAccount,
    hasSelection,
    accountLabelById,
    selectionLabel,
    eyebrowLabel,
    getAccountLabel,
    setActiveAccount,
    setSelectedAccounts,
    selectAllAccounts,
    toggleAllAccounts,
    toggleAccount,
    isAccountSelected,
    ensureDefaultSelection,
    removeDeletedAccount,
    getDefaultWriteAccountId
  }
}
