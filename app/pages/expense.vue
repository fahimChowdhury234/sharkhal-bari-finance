<script setup lang="ts">
import type { ExpenseRecord } from '~/types/finance'
import { confirmDelete } from '~/utils/confirmDelete'
import { downloadCsv } from '~/utils/exportCsv'
import { formatDisplayDate, todayIso } from '~/utils/formatDate'
import { formatMoney } from '~/utils/formatMoney'
import { dateSortOptions, sortByDate, type DateSortOrder } from '~/utils/sortByDate'

const { items, load, createOne, updateOne, removeOne, pending, error } = useCollectionApi<ExpenseRecord>('expense')
const toast = useToast()
const route = useRoute()
const router = useRouter()

const formKey = ref(0)
const saving = ref(false)
const editing = ref<ExpenseRecord | null>(null)
const drawerOpen = ref(false)
const paidToFilter = ref('')
const initialLoad = ref(false)
const dateSort = ref<DateSortOrder>('oldest')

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
  const rows = sortedItems.value.map((entry) => [
    entry.category,
    entry.paidTo,
    formatDisplayDate(entry.paidAt),
    entry.amount,
    entry.method,
  ])
  rows.push([
    'Total',
    '',
    '',
    totalAmount.value,
    '',
  ])

  downloadCsv(
    `expense-${todayIso()}.csv`,
    ['Category', 'Paid to', 'Date', 'Amount', 'Method'],
    rows
  )
}

function resetForm() {
  editing.value = null
  formKey.value += 1
}

function openAddDrawer() {
  editing.value = null
  formKey.value += 1
  drawerOpen.value = true
}

function openEditDrawer(entry: ExpenseRecord) {
  editing.value = entry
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
      await updateOne(editing.value.id, payload)
      toast.success('Expense updated.')
    } else {
      await createOne(payload)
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
    await removeOne(entry.id)
    toast.success('Expense deleted.')
    if (editing.value?.id === entry.id) {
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
        :hint="paidToFilter ? `of ${items.length} total` : 'Recorded this account'"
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
      <div v-else-if="sortedItems.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Category</th>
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
            <tr v-for="entry in sortedItems" :key="entry.id">
              <td class="cell-primary">
                <strong>{{ entry.category }}</strong>
                <span class="muted">{{ entry.paidTo }}</span>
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
              <th scope="row" colspan="3">Total</th>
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
    description="Payments, bills, and maintenance cost"
    @close="resetForm"
  >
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
