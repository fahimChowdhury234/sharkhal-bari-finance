<script setup lang="ts">
import type { IncomeRecord } from '~/types/finance'
import { confirmDelete } from '~/utils/confirmDelete'
import { downloadCsv } from '~/utils/exportCsv'
import { formatDisplayDate, todayIso } from '~/utils/formatDate'
import { formatMoney, formatOptionalMoney } from '~/utils/formatMoney'
import { dateSortOptions, sortByDate, type DateSortOrder } from '~/utils/sortByDate'

const { items, load, createOne, updateOne, removeOne, pending, error } = useCollectionApi<IncomeRecord>('income')
const toast = useToast()
const route = useRoute()
const router = useRouter()

const formKey = ref(0)
const saving = ref(false)
const editing = ref<IncomeRecord | null>(null)
const drawerOpen = ref(false)
const receivedByFilter = ref('')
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
  const rows = sortedItems.value.map((entry) => [
    entry.source,
    entry.receivedBy,
    formatDisplayDate(entry.receivedAt),
    entry.amount,
    entry.annualDue ?? '',
  ])
  rows.push([
    'Total',
    '',
    '',
    totalAmount.value,
    totalAnnualSubscription.value,
  ])

  downloadCsv(
    `income-${todayIso()}.csv`,
    ['Source', 'Received by', 'Date', 'Amount', 'Annual subscription'],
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

function openEditDrawer(entry: IncomeRecord) {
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
      toast.success('Income updated.')
    } else {
      await createOne(payload)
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
    await removeOne(entry.id)
    toast.success('Income deleted.')
    if (editing.value?.id === entry.id) {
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
        :hint="receivedByFilter ? `of ${items.length} total` : 'Recorded this account'"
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
      <div v-else-if="sortedItems.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Source</th>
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
            <tr v-for="entry in sortedItems" :key="entry.id">
              <td class="cell-primary">
                <strong>{{ entry.source }}</strong>
                <span class="muted">{{ entry.category }}</span>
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
              <th scope="row" colspan="3">Total</th>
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
    description="Money received from members or other sources"
    @close="resetForm"
  >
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
