import {
  collection as fsCollection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc
} from 'firebase/firestore'
import { financeSeed } from '~/data/financeSeed'
import type { CollectionName as FinanceCollectionName } from '~/types/finance'

export type CollectionName = FinanceCollectionName

type ListenerState = {
  unsubscribe: () => void
  ready: Promise<void>
}

const listenerState = new Map<string, ListenerState>()

function cloneSeed<T>(rows: T[], accountId: string) {
  return rows.map((row) => ({ ...row, accountId })) as T[]
}

function now() {
  return new Date().toISOString()
}

function stripClientFields(payload: Record<string, unknown>) {
  const { accountId: _accountId, ...rest } = payload
  return rest
}

function sortByUpdatedAtDesc<T>(rows: T[]) {
  return [...rows].sort((a, b) => {
    const timestamped = a as { updatedAt?: string; createdAt?: string }
    const otherTimestamped = b as { updatedAt?: string; createdAt?: string }
    const aKey = timestamped.updatedAt ?? timestamped.createdAt ?? ''
    const bKey = otherTimestamped.updatedAt ?? otherTimestamped.createdAt ?? ''
    return bKey.localeCompare(aKey)
  })
}

export function useCollectionApi<T>(collectionName: CollectionName) {
  const seedData = financeSeed[collectionName] as T[]
  const { loaded: accountsLoaded, load: loadAccounts } = useAccounts()
  const { activeAccountId, selectedAccountIds, ensureDefaultSelection } = useActiveAccount()
  const pending = ref(false)
  const error = ref<string | null>(null)
  const nuxtApp = useNuxtApp()
  let loadToken = 0

  function stateKey(accountId: string) {
    return `finance-${accountId}-${collectionName}`
  }

  function listenerKey(accountId: string) {
    return `${accountId}:${collectionName}`
  }

  function itemsStateFor(accountId: string) {
    return useState<T[]>(stateKey(accountId), () => [])
  }

  const items = computed<T[]>(() => {
    const ids = selectedAccountIds.value
    if (ids.length === 0) {
      return []
    }

    if (ids.length === 1 && ids[0]) {
      return itemsStateFor(ids[0]).value
    }

    const merged: T[] = []
    const seen = new Set<string>()

    for (const accountId of ids) {
      for (const entry of itemsStateFor(accountId).value) {
        const record = entry as { id?: string; accountId?: string }
        const key = `${record.accountId ?? accountId}:${record.id ?? ''}`
        if (seen.has(key)) {
          continue
        }

        seen.add(key)
        merged.push(entry)
      }
    }

    return sortByUpdatedAtDesc<T>(merged)
  })

  function getFirestore() {
    return nuxtApp.$firestore
  }

  function accountCollectionRef(firestore: NonNullable<typeof nuxtApp.$firestore>, accountId: string) {
    return fsCollection(firestore, 'accounts', accountId, collectionName)
  }

  function toRecord(id: string, accountId: string, data: Record<string, unknown>) {
    return {
      ...data,
      id,
      accountId
    } as T
  }

  function syncFromSnapshot(
    accountId: string,
    snapshot: { docs: Array<{ id: string; data(): Record<string, unknown> }> }
  ) {
    const records = snapshot.docs.map((entry) => toRecord(entry.id, accountId, entry.data()))
    itemsStateFor(accountId).value = sortByUpdatedAtDesc<T>(records)
  }

  function stopListener(accountId: string) {
    const key = listenerKey(accountId)
    const existing = listenerState.get(key)
    if (existing) {
      existing.unsubscribe()
      listenerState.delete(key)
    }
  }

  function startRealtimeSync(firestore: NonNullable<typeof nuxtApp.$firestore>, accountId: string) {
    const key = listenerKey(accountId)
    const existing = listenerState.get(key)
    if (existing) {
      return existing.ready
    }

    const state: ListenerState = {
      unsubscribe: () => {},
      ready: Promise.resolve()
    }
    let settled = false

    const ready = new Promise<void>((resolve, reject) => {
      state.unsubscribe = onSnapshot(
        accountCollectionRef(firestore, accountId),
        (snapshot) => {
          syncFromSnapshot(accountId, snapshot)
          error.value = null

          if (!settled) {
            settled = true
            resolve()
          }
        },
        (err) => {
          if (!settled) {
            settled = true
            state.unsubscribe()
            listenerState.delete(key)
            reject(err)
          } else {
            error.value = err instanceof Error ? err.message : `Failed to load ${collectionName}`
          }
        }
      )
    })

    state.ready = ready
    listenerState.set(key, state)
    return ready
  }

  async function load() {
    const token = ++loadToken

    if (!accountsLoaded.value) {
      pending.value = true
      await loadAccounts()
      ensureDefaultSelection()
      if (token !== loadToken) {
        return
      }
    }

    const ids = [...selectedAccountIds.value]

    if (ids.length === 0) {
      if (token === loadToken) {
        pending.value = false
        error.value = null
      }
      return
    }

    const firestore = getFirestore()
    if (!firestore) {
      error.value = null
      for (const accountId of ids) {
        const state = itemsStateFor(accountId)
        if (!state.value.length) {
          state.value = cloneSeed(seedData, accountId)
        }
      }
      if (token === loadToken) {
        pending.value = false
      }
      return
    }

    const needsSync = ids.some((accountId) => !listenerState.has(listenerKey(accountId)))
    if (needsSync) {
      pending.value = true
    }
    error.value = null

    try {
      await Promise.all(ids.map((accountId) => startRealtimeSync(firestore, accountId)))
    } catch (err) {
      if (token === loadToken) {
        error.value = err instanceof Error ? err.message : `Failed to load ${collectionName}`
      }
    } finally {
      if (token === loadToken) {
        pending.value = false
      }
    }
  }

  let previousAccountIds = [...selectedAccountIds.value]

  watch(
    () => selectedAccountIds.value.join(','),
    () => {
      const nextIds = [...selectedAccountIds.value]
      const nextSet = new Set(nextIds)

      for (const previousId of previousAccountIds) {
        if (!nextSet.has(previousId)) {
          stopListener(previousId)
        }
      }

      previousAccountIds = nextIds
      load()
    }
  )

  function findRecordAccountId(id: string) {
    const matches = new Set<string>()
    for (const accountId of selectedAccountIds.value) {
      const hasMatch = itemsStateFor(accountId).value.some(
        (item) => (item as { id?: string }).id === id
      )
      if (hasMatch) {
        matches.add(accountId)
      }
    }

    if (matches.size === 1) {
      return Array.from(matches)[0] ?? null
    }

    return null
  }

  async function createOne(payload: Record<string, unknown>, targetAccountId?: string) {
    const accountId = targetAccountId ?? activeAccountId.value
    if (!accountId) {
      throw new Error('Select an account before adding records.')
    }

    const firestore = getFirestore()
    const record = {
      ...stripClientFields(payload),
      createdAt: now(),
      updatedAt: now()
    }

    if (!firestore) {
      const localRecord = {
        id: `${collectionName}-${Math.random().toString(36).slice(2, 10)}`,
        accountId,
        ...record
      } as T

      const state = itemsStateFor(accountId)
      state.value = sortByUpdatedAtDesc([localRecord, ...state.value])
      return
    }

    const ref = doc(accountCollectionRef(firestore, accountId))
    await setDoc(ref, {
      id: ref.id,
      ...record
    })
    await load()
  }

  async function updateOne(id: string, payload: Record<string, unknown>, targetAccountId?: string) {
    const accountId = targetAccountId ?? activeAccountId.value ?? findRecordAccountId(id)
    if (!accountId) {
      throw new Error('Select an account before editing records.')
    }

    const firestore = getFirestore()
    const updatedFields = {
      ...stripClientFields(payload),
      updatedAt: now()
    }

    if (!firestore) {
      const state = itemsStateFor(accountId)
      state.value = sortByUpdatedAtDesc(
        state.value.map((item) => {
          if ((item as { id: string }).id !== id) {
            return item
          }

          return {
            ...item,
            ...updatedFields,
            accountId
          } as T
        })
      )
      return
    }

    await updateDoc(doc(accountCollectionRef(firestore, accountId), id), updatedFields)
    await load()
  }

  async function removeOne(id: string, targetAccountId?: string) {
    const accountId = targetAccountId ?? activeAccountId.value ?? findRecordAccountId(id)
    if (!accountId) {
      throw new Error('Select an account before removing records.')
    }

    const firestore = getFirestore()

    if (!firestore) {
      const state = itemsStateFor(accountId)
      state.value = state.value.filter((item) => (item as { id: string }).id !== id)
      return
    }

    await deleteDoc(doc(accountCollectionRef(firestore, accountId), id))
    await load()
  }

  return { items, pending, error, load, createOne, updateOne, removeOne }
}
