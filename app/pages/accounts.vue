<script setup lang="ts">
import type { Account } from '~/types/finance'
import { confirmDelete } from '~/utils/confirmDelete'
import { countLegacyDocs, migrateLegacyAccount } from '~/utils/migrateLegacyAccount'
import { formatDisplayDate, todayIso } from '~/utils/formatDate'

const {
  items: accounts,
  load: loadAccounts,
  createOne,
  updateOne,
  removeOne,
  pending,
  error
} = useAccounts()
const { activeAccountId, setActiveAccount } = useActiveAccount()
const nuxtApp = useNuxtApp()
const toast = useToast()

const drawerOpen = ref(false)
const editing = ref<Account | null>(null)
const saving = ref(false)
const initialLoad = ref(false)

const legacyDocCount = ref(0)
const migrating = ref(false)

function createDefaults() {
  return {
    label: '',
    startDate: todayIso(),
    endDate: todayIso(),
    isActive: false
  }
}

const form = reactive(createDefaults())

onMounted(async () => {
  await loadAccounts()
  initialLoad.value = true

  if (!activeAccountId.value) {
    const active = accounts.value.find((account) => account.isActive)
    if (active) {
      setActiveAccount(active.id)
    }
  }

  const firestore = nuxtApp.$firestore
  if (firestore) {
    legacyDocCount.value = await countLegacyDocs(firestore)
  }
})

function openAddDrawer() {
  editing.value = null
  Object.assign(form, createDefaults())
  drawerOpen.value = true
}

function openEditDrawer(account: Account) {
  editing.value = account
  Object.assign(form, {
    label: account.label,
    startDate: account.startDate,
    endDate: account.endDate,
    isActive: account.isActive
  })
  drawerOpen.value = true
}

function closeDrawer() {
  drawerOpen.value = false
  editing.value = null
}

async function handleSubmit() {
  if (form.endDate < form.startDate) {
    toast.error('End date must be on or after the start date.')
    return
  }

  saving.value = true

  try {
    const payload = {
      label: form.label,
      startDate: form.startDate,
      endDate: form.endDate,
      isActive: form.isActive
    }

    if (editing.value) {
      await updateOne(editing.value.id, payload)
      toast.success('Account updated.')
    } else {
      const id = await createOne(payload)
      toast.success('Account created.')
      if (form.isActive && id) {
        setActiveAccount(id)
      }
    }

    closeDrawer()
  } catch (err) {
    toast.error(errorMessage(err, 'Could not save account. Please try again.'))
  } finally {
    saving.value = false
  }
}

async function handleDelete(account: Account) {
  if (!(await confirmDelete(`Delete account "${account.label}"? This does not delete its data.`))) {
    return
  }

  try {
    await removeOne(account.id)
    toast.success('Account deleted.')
    if (activeAccountId.value === account.id) {
      setActiveAccount(null)
    }
  } catch (err) {
    toast.error(errorMessage(err, 'Could not delete account. Please try again.'))
  }
}

function handleSetActive(account: Account) {
  setActiveAccount(account.id)
  toast.info(`Switched to ${account.label}.`)
}

async function handleMigrate() {
  const firestore = nuxtApp.$firestore
  if (!firestore || !activeAccountId.value) {
    return
  }

  migrating.value = true

  try {
    const migrated = await migrateLegacyAccount(firestore, activeAccountId.value)
    legacyDocCount.value = await countLegacyDocs(firestore)
    toast.success(`Migrated ${migrated} record(s) into the active account.`)
  } catch (err) {
    toast.error(errorMessage(err, 'Migration failed. Please try again.'))
  } finally {
    migrating.value = false
  }
}
</script>

<template>
  <div class="stack">
    <section class="card">
      <header class="card-header">
        <div>
          <h2 class="card-title">Yearly accounts</h2>
          <p class="card-subtitle">Each account keeps its own members, income, and expense records</p>
        </div>
        <div class="header-actions">
          <button class="btn primary" type="button" @click="openAddDrawer">
            <AppIcon name="plus" :size="16" />
            <span>New account</span>
          </button>
        </div>
      </header>

      <LoadingState
        v-if="pending || !initialLoad"
        label="Loading accounts"
        subtitle="Fetching the latest records"
      />
      <EmptyState v-else-if="error" tone="error" title="Couldn't load accounts" :description="error" />
      <div v-else-if="accounts.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Label</th>
              <th scope="col">Date range</th>
              <th scope="col">Status</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="account in accounts" :key="account.id" :class="{ 'is-current': activeAccountId === account.id }">
              <td class="cell-primary">
                <strong>{{ account.label }}</strong>
                <span v-if="account.isActive" class="muted">Default account</span>
              </td>
              <td data-label="Date range" class="nowrap">
                {{ formatDisplayDate(account.startDate) }} – {{ formatDisplayDate(account.endDate) }}
              </td>
              <td data-label="Status">
                <span class="badge" :class="activeAccountId === account.id ? 'badge-success' : 'badge-neutral'">
                  {{ activeAccountId === account.id ? 'Viewing now' : 'Not selected' }}
                </span>
              </td>
              <td class="cell-actions">
                <div class="row-actions">
                  <button
                    v-if="activeAccountId !== account.id"
                    class="btn sm secondary"
                    type="button"
                    @click="handleSetActive(account)"
                  >
                    Switch
                  </button>
                  <button class="btn sm ghost" type="button" @click="openEditDrawer(account)">
                    <AppIcon name="edit" :size="15" />
                    <span>Edit</span>
                  </button>
                  <button class="btn sm danger" type="button" @click="handleDelete(account)">
                    <AppIcon name="trash" :size="15" />
                    <span>Delete</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <EmptyState
        v-else
        icon="calendar"
        title="No accounts yet"
        description="Create one for the current cycle, for example “2025-2026”."
      >
        <button class="btn primary" type="button" @click="openAddDrawer">
          <AppIcon name="plus" :size="16" />
          <span>New account</span>
        </button>
      </EmptyState>
    </section>

    <section v-if="legacyDocCount > 0" class="card callout">
      <span class="callout-icon"><AppIcon name="info" :size="20" /></span>
      <div class="callout-body">
        <h2 class="card-title">Migrate existing data</h2>
        <p class="muted">
          Found {{ legacyDocCount }} record(s) in the old shared members/income/expense collections.
          Migrating copies them into the currently selected account — it does not delete the originals,
          so it's safe to re-run or verify before removing them manually later.
        </p>
        <div class="callout-actions">
          <button
            class="btn primary"
            type="button"
            :disabled="!activeAccountId || migrating"
            @click="handleMigrate"
          >
            {{ migrating ? 'Migrating…' : 'Migrate into active account' }}
          </button>
          <span v-if="!activeAccountId" class="muted">Select or create an account above first.</span>
        </div>
      </div>
    </section>
  </div>

  <SideDrawer
    v-model="drawerOpen"
    :kicker="editing ? 'Edit account' : 'New account'"
    :title="editing ? 'Edit account' : 'New account'"
    description="Define the yearly cycle for this account"
    @close="closeDrawer"
  >
    <form class="form" @submit.prevent="handleSubmit">
      <div class="field">
        <label for="account-label">Label</label>
        <input id="account-label" v-model="form.label" type="text" placeholder="2025-2026" required>
      </div>

      <div class="form-grid">
        <div class="field">
          <label for="account-start">Start date</label>
          <input id="account-start" v-model="form.startDate" type="date" required>
        </div>

        <div class="field">
          <label for="account-end">End date</label>
          <input id="account-end" v-model="form.endDate" type="date" :min="form.startDate" required>
        </div>
      </div>

      <label class="checkbox" for="account-active">
        <input id="account-active" v-model="form.isActive" type="checkbox">
        <span>
          <strong>Default active account</strong>
          <span class="muted">Opened automatically on devices with no account selected</span>
        </span>
      </label>

      <div class="form-actions">
        <button class="btn secondary" type="button" :disabled="saving" @click="closeDrawer">Cancel</button>
        <button class="btn primary" type="submit" :disabled="saving">
          {{ saving ? 'Saving…' : (editing ? 'Update account' : 'Create account') }}
        </button>
      </div>
    </form>
  </SideDrawer>
</template>
