<script setup lang="ts">
import type { IncomeRecord } from '~/types/finance'
import { confirmDelete } from '~/utils/confirmDelete'
import { downloadCsv } from '~/utils/exportCsv'
import { formatDisplayDate, todayIso } from '~/utils/formatDate'
import { formatMoney, formatOptionalMoney } from '~/utils/formatMoney'
import { dateSortOptions, sortByDate, type DateSortOrder } from '~/utils/sortByDate'

const { items, load, createOne, updateOne, removeOne, pending, error } = useCollectionApi<IncomeRecord>('income')
const { items: accounts } = useAccounts()
const {
  hasSelection,
  isAllSelected,
  isMultiAccount,
  selectedAccounts,
  getAccountLabel,
  getDefaultWriteAccountId,
  selectAllAccounts
} = useActiveAccount()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const formKey = ref(0)
const saving = ref(false)
const editing = ref<IncomeRecord | null>(null)
const targetAccountId = ref('')
const drawerOpen = ref(false)
const receivedByFilter = ref('')
const initialLoad = ref(false)
const dateSort = ref<DateSortOrder>('oldest')

const writeAccountOptions = computed(() =>
  selectedAccounts.value.length ? selectedAccounts.value : accounts.value
)

const showDrawerAccountPicker = computed(() =>
  !editing.value && (isMultiAccount.value || !hasSelection.value) && writeAccountOptions.value.length > 0
)

const drawerDescription = computed(() => {
  if (editing.value && isMultiAccount.value) {
    const label = getAccountLabel(editing.value.accountId)
    if (label) {
      return `Account · ${label}`
    }
  }
  return 'Money received from members or other sources'
})

const entriesHint = computed(() => {
  if (receivedByFilter.value) {
    return `of ${items.value.length} total`
  }

  if (isMultiAccount.value) {
    return isAllSelected.value ? 'Across all accounts' : 'Across selected accounts'
  }

  return 'Recorded this account'
})

watch(
  writeAccountOptions,
  (options) => {
    if (!drawerOpen.value || editing.value) {
      return
    }
    if (!options.some((account) => account.id === targetAccountId.value)) {
      targetAccountId.value = getDefaultWriteAccountId() ?? options[0]?.id ?? ''
    }
  },
  { deep: false }
)

onMounted(async () => {
  if (route.query.new) {
    openAddDrawer()
    router.replace({ query: {} })
  }

  await load()
  initialLoad.value = true
})

const filteredItems = computed(() => {
  const query = receivedByFilter.value.trim().toLowerCase()
  if (!query) {
    return items.value
  }

  return items.value.filter((entry) => entry.receivedBy.toLowerCase().includes(query))
})

const sortedItems = computed(() => sortByDate(filteredItems.value, 'receivedAt', dateSort.value))

function toggleDateSort() {
  dateSort.value = dateSort.value === 'newest' ? 'oldest' : 'newest'
}

const totalAmount = computed(() => filteredItems.value.reduce((sum, entry) => sum + entry.amount, 0))
const totalAnnualSubscription = computed(() => filteredItems.value.reduce((sum, entry) => sum + (entry.annualDue ?? 0), 0))

function clearReceivedByFilter() {
  receivedByFilter.value = ''
}

function exportIncomeCsv() {
  const includeAccount = isMultiAccount.value
  const headers = includeAccount
    ? ['Account', 'Source', 'Received by', 'Date', 'Amount', 'Annual subscription']
    : ['Source', 'Received by', 'Date', 'Amount', 'Annual subscription']

  const rows = sortedItems.value.map((entry) => {
    const baseRow = [
      entry.source,
      entry.receivedBy,
      formatDisplayDate(entry.receivedAt),
      entry.amount,
      entry.annualDue ?? ''
    ]
    return includeAccount ? [getAccountLabel(entry.accountId), ...baseRow] : baseRow
  })

  rows.push(
    includeAccount
      ? ['Total', '', '', '', totalAmount.value, totalAnnualSubscription.value]
      : ['Total', '', '', totalAmount.value, totalAnnualSubscription.value]
  )

  downloadCsv(`income-${todayIso()}.csv`, headers, rows)
}

function resetForm() {
  editing.value = null
  targetAccountId.value = ''
  formKey.value += 1
}

function openAddDrawer() {
  editing.value = null
  targetAccountId.value = getDefaultWriteAccountId() ?? writeAccountOptions.value[0]?.id ?? ''
  formKey.value += 1
  drawerOpen.value = true
}

function openEditDrawer(entry: IncomeRecord) {
  editing.value = entry
  targetAccountId.value = entry.accountId ?? ''
  formKey.value += 1
  drawerOpen.value = true
}

function closeDrawer() {
  drawerOpen.value = false
  resetForm()
}

async function handleSubmit(payload: Record<string, unknown>) {
  saving.value = true

  try {
    if (editing.value) {
      await updateOne(editing.value.id, payload, editing.value.accountId)
      toast.success('Income updated.')
    } else {
      await createOne(payload, targetAccountId.value || undefined)
      toast.success('Income added.')
    }

    closeDrawer()
  } catch (err) {
    toast.error(errorMessage(err, 'Could not save income. Please try again.'))
  } finally {
    saving.value = false
  }
}

async function handleDelete(entry: IncomeRecord) {
  if (!(await confirmDelete(`Delete the income entry from ${entry.source}?`))) {
    return
  }

  try {
    await removeOne(entry.id, entry.accountId)
    toast.success('Income deleted.')
    if (editing.value?.id === entry.id && editing.value?.accountId === entry.accountId) {
      closeDrawer()
    }
  } catch (err) {
    toast.error(errorMessage(err, 'Could not delete income. Please try again.'))
  }
}
</script>

<template>
  <div class="stack">
    <section class="stat-grid cols-3" aria-label="Income summary">
      <StatCard
        label="Total received"
        :value="formatMoney(totalAmount)"
        :hint="receivedByFilter ? 'Matching the current filter' : 'All income entries'"
        icon="income"
      />
      <StatCard
        label="Entries"
        :value="String(filteredItems.length)"
        :hint="entriesHint"
        icon="calendar"
        tone="neutral"
      />
      <StatCard
        label="Annual subscription"
        :value="formatMoney(totalAnnualSubscription)"
        hint="Sum of annual amounts"
        icon="wallet"
        tone="info"
      />
    </section>

    <section class="card">
      <header class="card-header">
        <div>
          <h2 class="card-title">Income entries</h2>
          <p class="card-subtitle">Money received from members or other sources</p>
        </div>
        <div class="header-actions">
          <button class="btn secondary" type="button" :disabled="!sortedItems.length" @click="exportIncomeCsv">
            <AppIcon name="download" :size="16" />
            <span>CSV</span>
          </button>
          <button class="btn primary" type="button" @click="openAddDrawer">
            <AppIcon name="plus" :size="16" />
            <span>Add income</span>
          </button>
        </div>
      </header>

      <div class="filter-bar">
        <div class="field grow">
          <label for="income-received-by-filter">Received by</label>
          <div class="input-affix">
            <span class="affix" aria-hidden="true"><AppIcon name="search" :size="16" /></span>
            <input
              id="income-received-by-filter"
              v-model="receivedByFilter"
              type="search"
              placeholder="Filter by collector name…"
              autocomplete="off"
            >
          </div>
        </div>
        <div class="field">
          <label for="income-date-sort">Sort by date</label>
          <select id="income-date-sort" v-model="dateSort">
            <option v-for="option in dateSortOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <button v-if="receivedByFilter" class="btn ghost" type="button" @click="clearReceivedByFilter">
          Clear
        </button>
      </div>

      <LoadingState
        v-if="pending || !initialLoad"
        label="Loading income"
        subtitle="Fetching the latest records"
      />
      <EmptyState v-else-if="error" tone="error" title="Couldn't load income" :description="error" />
      <EmptyState
        v-else-if="!hasSelection && accounts.length"
        icon="calendar"
        title="No account selected"
        description="Choose one or more accounts from the selector above to view income."
      >
        <button class="btn primary" type="button" @click="selectAllAccounts">
          <AppIcon name="check" :size="16" />
          <span>Select all accounts</span>
        </button>
      </EmptyState>
      <div v-else-if="sortedItems.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th v-if="isMultiAccount" scope="col">Account</th>
              <th scope="col">Received by</th>
              <th scope="col" :aria-sort="dateSort === 'newest' ? 'descending' : 'ascending'">
                <button
                  class="th-sort"
                  type="button"
                  :title="dateSort === 'newest' ? 'Showing newest first — click for oldest first' : 'Showing oldest first — click for newest first'"
                  @click="toggleDateSort"
                >
                  Date
                  <AppIcon :name="dateSort === 'newest' ? 'arrowDown' : 'arrowUp'" :size="14" />
                </button>
              </th>
              <th scope="col" class="num">Amount</th>
              <th scope="col" class="num">Annual sub.</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in sortedItems" :key="`${entry.accountId ?? ''}:${entry.id}`">
              <td class="cell-primary">
                <strong>{{ entry.source }}</strong>
                <span class="muted">{{ entry.category }}</span>
              </td>
              <td v-if="isMultiAccount" data-label="Account" class="nowrap">
                <span class="account-tag">{{ getAccountLabel(entry.accountId) || '—' }}</span>
              </td>
              <td data-label="Received by">{{ entry.receivedBy }}</td>
              <td data-label="Date" class="nowrap">{{ formatDisplayDate(entry.receivedAt) }}</td>
              <td data-label="Amount" class="num"><strong>{{ formatMoney(entry.amount) }}</strong></td>
              <td data-label="Annual sub." class="num">{{ formatOptionalMoney(entry.annualDue) }}</td>
              <td class="cell-actions">
                <div class="row-actions">
                  <button class="btn sm ghost" type="button" @click="openEditDrawer(entry)">
                    <AppIcon name="edit" :size="15" />
                    <span>Edit</span>
                  </button>
                  <button class="btn sm danger" type="button" @click="handleDelete(entry)">
                    <AppIcon name="trash" :size="15" />
                    <span>Delete</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="table-total">
              <th scope="row" :colspan="isMultiAccount ? 4 : 3">Total</th>
              <td data-label="Amount" class="num">{{ formatMoney(totalAmount) }}</td>
              <td data-label="Annual sub." class="num">{{ formatMoney(totalAnnualSubscription) }}</td>
              <td class="cell-actions" />
            </tr>
          </tfoot>
        </table>
      </div>
      <EmptyState
        v-else-if="receivedByFilter"
        icon="search"
        title="No matching income"
        :description="`Nothing was received by “${receivedByFilter}”.`"
      >
        <button class="btn secondary" type="button" @click="clearReceivedByFilter">Clear filter</button>
      </EmptyState>
      <EmptyState v-else icon="income" title="No income yet" description="Record the first collection to get started.">
        <button class="btn primary" type="button" @click="openAddDrawer">
          <AppIcon name="plus" :size="16" />
          <span>Add income</span>
        </button>
      </EmptyState>
    </section>
  </div>

  <SideDrawer
    v-model="drawerOpen"
    :kicker="editing ? 'Edit record' : 'New record'"
    :title="editing ? 'Edit income' : 'Add income'"
    :description="drawerDescription"
    @close="resetForm"
  >
    <div v-if="showDrawerAccountPicker" class="field drawer-account-field">
      <label for="income-target-account">Account</label>
      <select id="income-target-account" v-model="targetAccountId" required>
        <option v-for="account in writeAccountOptions" :key="account.id" :value="account.id">
          {{ account.label }}
        </option>
      </select>
    </div>

    <IncomeForm
      :key="formKey"
      :initial-values="editing ?? undefined"
      :busy="saving"
      :submit-label="editing ? 'Update income' : 'Add income'"
      @submit="handleSubmit"
      @cancel="closeDrawer"
    />
  </SideDrawer>
</template>
