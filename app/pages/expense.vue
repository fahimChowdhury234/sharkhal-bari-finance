<script setup lang="ts">
import type { ExpenseRecord } from '~/types/finance'
import { confirmDelete } from '~/utils/confirmDelete'
import { downloadCsv } from '~/utils/exportCsv'
import { formatDisplayDate, todayIso } from '~/utils/formatDate'
import { formatMoney } from '~/utils/formatMoney'
import { dateSortOptions, sortByDate, type DateSortOrder } from '~/utils/sortByDate'

const { items, load, createOne, updateOne, removeOne, pending, error } = useCollectionApi<ExpenseRecord>('expense')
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
const editing = ref<ExpenseRecord | null>(null)
const targetAccountId = ref('')
const drawerOpen = ref(false)
const paidToFilter = ref('')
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
  return 'Payments, bills, and maintenance cost'
})

const entriesHint = computed(() => {
  if (paidToFilter.value) {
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
  const query = paidToFilter.value.trim().toLowerCase()
  if (!query) {
    return items.value
  }

  return items.value.filter((entry) => entry.paidTo.toLowerCase().includes(query))
})

const sortedItems = computed(() => sortByDate(filteredItems.value, 'paidAt', dateSort.value))

function toggleDateSort() {
  dateSort.value = dateSort.value === 'newest' ? 'oldest' : 'newest'
}

const totalAmount = computed(() => filteredItems.value.reduce((sum, entry) => sum + entry.amount, 0))

const largestExpense = computed(() => filteredItems.value.reduce<ExpenseRecord | null>(
  (largest, entry) => (!largest || entry.amount > largest.amount ? entry : largest),
  null
))

function clearPaidToFilter() {
  paidToFilter.value = ''
}

function exportExpenseCsv() {
  const includeAccount = isMultiAccount.value
  const headers = includeAccount
    ? ['Account', 'Category', 'Paid to', 'Date', 'Amount', 'Method']
    : ['Category', 'Paid to', 'Date', 'Amount', 'Method']

  const rows = sortedItems.value.map((entry) => {
    const baseRow = [
      entry.category,
      entry.paidTo,
      formatDisplayDate(entry.paidAt),
      entry.amount,
      entry.method
    ]
    return includeAccount ? [getAccountLabel(entry.accountId), ...baseRow] : baseRow
  })

  rows.push(
    includeAccount
      ? ['Total', '', '', '', totalAmount.value, '']
      : ['Total', '', '', totalAmount.value, '']
  )

  downloadCsv(`expense-${todayIso()}.csv`, headers, rows)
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

function openEditDrawer(entry: ExpenseRecord) {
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
      toast.success('Expense updated.')
    } else {
      await createOne(payload, targetAccountId.value || undefined)
      toast.success('Expense added.')
    }

    closeDrawer()
  } catch (err) {
    toast.error(errorMessage(err, 'Could not save expense. Please try again.'))
  } finally {
    saving.value = false
  }
}

async function handleDelete(entry: ExpenseRecord) {
  if (!(await confirmDelete(`Delete the ${entry.category} expense paid to ${entry.paidTo}?`))) {
    return
  }

  try {
    await removeOne(entry.id, entry.accountId)
    toast.success('Expense deleted.')
    if (editing.value?.id === entry.id && editing.value?.accountId === entry.accountId) {
      closeDrawer()
    }
  } catch (err) {
    toast.error(errorMessage(err, 'Could not delete expense. Please try again.'))
  }
}
</script>

<template>
  <div class="stack">
    <section class="stat-grid cols-3" aria-label="Expense summary">
      <StatCard
        label="Total spent"
        :value="formatMoney(totalAmount)"
        :hint="paidToFilter ? 'Matching the current filter' : 'All expense entries'"
        icon="expense"
        tone="accent"
      />
      <StatCard
        label="Entries"
        :value="String(filteredItems.length)"
        :hint="entriesHint"
        icon="calendar"
        tone="neutral"
      />
      <StatCard
        label="Largest payment"
        :value="largestExpense ? formatMoney(largestExpense.amount) : '—'"
        :hint="largestExpense ? largestExpense.category : 'No payments yet'"
        icon="wallet"
        tone="info"
      />
    </section>

    <section class="card">
      <header class="card-header">
        <div>
          <h2 class="card-title">Expense entries</h2>
          <p class="card-subtitle">Payments, bills, and maintenance cost</p>
        </div>
        <div class="header-actions">
          <button class="btn secondary" type="button" :disabled="!sortedItems.length" @click="exportExpenseCsv">
            <AppIcon name="download" :size="16" />
            <span>CSV</span>
          </button>
          <button class="btn primary" type="button" @click="openAddDrawer">
            <AppIcon name="plus" :size="16" />
            <span>Add expense</span>
          </button>
        </div>
      </header>

      <div class="filter-bar">
        <div class="field grow">
          <label for="expense-paid-to-filter">Paid to</label>
          <div class="input-affix">
            <span class="affix" aria-hidden="true"><AppIcon name="search" :size="16" /></span>
            <input
              id="expense-paid-to-filter"
              v-model="paidToFilter"
              type="search"
              placeholder="Filter by person or vendor…"
              autocomplete="off"
            >
          </div>
        </div>
        <div class="field">
          <label for="expense-date-sort">Sort by date</label>
          <select id="expense-date-sort" v-model="dateSort">
            <option v-for="option in dateSortOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <button v-if="paidToFilter" class="btn ghost" type="button" @click="clearPaidToFilter">
          Clear
        </button>
      </div>

      <LoadingState
        v-if="pending || !initialLoad"
        label="Loading expense"
        subtitle="Fetching the latest records"
      />
      <EmptyState v-else-if="error" tone="error" title="Couldn't load expense" :description="error" />
      <EmptyState
        v-else-if="!hasSelection && accounts.length"
        icon="calendar"
        title="No account selected"
        description="Choose one or more accounts from the selector above to view expenses."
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
              <th scope="col">Category</th>
              <th v-if="isMultiAccount" scope="col">Account</th>
              <th scope="col">Method</th>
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
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in sortedItems" :key="`${entry.accountId ?? ''}:${entry.id}`">
              <td class="cell-primary">
                <strong>{{ entry.category }}</strong>
                <span class="muted">{{ entry.paidTo }}</span>
              </td>
              <td v-if="isMultiAccount" data-label="Account" class="nowrap">
                <span class="account-tag">{{ getAccountLabel(entry.accountId) || '—' }}</span>
              </td>
              <td data-label="Method">{{ entry.method || '—' }}</td>
              <td data-label="Date" class="nowrap">{{ formatDisplayDate(entry.paidAt) }}</td>
              <td data-label="Amount" class="num"><strong>{{ formatMoney(entry.amount) }}</strong></td>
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
              <td class="cell-actions" />
            </tr>
          </tfoot>
        </table>
      </div>
      <EmptyState
        v-else-if="paidToFilter"
        icon="search"
        title="No matching expense"
        :description="`Nothing was paid to “${paidToFilter}”.`"
      >
        <button class="btn secondary" type="button" @click="clearPaidToFilter">Clear filter</button>
      </EmptyState>
      <EmptyState v-else icon="expense" title="No expense yet" description="Record the first payment to get started.">
        <button class="btn primary" type="button" @click="openAddDrawer">
          <AppIcon name="plus" :size="16" />
          <span>Add expense</span>
        </button>
      </EmptyState>
    </section>
  </div>

  <SideDrawer
    v-model="drawerOpen"
    :kicker="editing ? 'Edit record' : 'New record'"
    :title="editing ? 'Edit expense' : 'Add expense'"
    :description="drawerDescription"
    @close="resetForm"
  >
    <div v-if="showDrawerAccountPicker" class="field drawer-account-field">
      <label for="expense-target-account">Account</label>
      <select id="expense-target-account" v-model="targetAccountId" required>
        <option v-for="account in writeAccountOptions" :key="account.id" :value="account.id">
          {{ account.label }}
        </option>
      </select>
    </div>

    <ExpenseForm
      :key="formKey"
      :initial-values="editing ?? undefined"
      :busy="saving"
      :submit-label="editing ? 'Update expense' : 'Add expense'"
      @submit="handleSubmit"
      @cancel="closeDrawer"
    />
  </SideDrawer>
</template>
