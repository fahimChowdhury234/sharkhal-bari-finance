<script setup lang="ts">
import type { ExpenseRecord, IncomeRecord, MemberRecord } from '~/types/finance'
import type { IconName } from '~/utils/icons'
import { formatDisplayDate } from '~/utils/formatDate'
import { formatMoney } from '~/utils/formatMoney'

const membersState = useCollectionApi<MemberRecord>('members')
const incomeState = useCollectionApi<IncomeRecord>('income')
const expenseState = useCollectionApi<ExpenseRecord>('expense')
const { items: accounts } = useAccounts()
const { hasSelection, isMultiAccount, getAccountLabel, selectAllAccounts } = useActiveAccount()

const members = computed(() => membersState.items.value)
const income = computed(() => incomeState.items.value)
const expense = computed(() => expenseState.items.value)

const totalIncome = computed(() => income.value.reduce((sum, row) => sum + row.amount, 0))
const totalExpense = computed(() => expense.value.reduce((sum, row) => sum + row.amount, 0))
const netBalance = computed(() => totalIncome.value - totalExpense.value)
const activeMembers = computed(() => members.value.filter((member) => member.status === 'active').length)

const RECENT_LIMIT = 5
const recentIncome = computed(() => [...income.value].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).slice(0, RECENT_LIMIT))
const recentExpense = computed(() => [...expense.value].sort((a, b) => b.paidAt.localeCompare(a.paidAt)).slice(0, RECENT_LIMIT))
const loading = computed(() => membersState.pending.value || incomeState.pending.value || expenseState.pending.value)
const loadError = computed(() => membersState.error.value || incomeState.error.value || expenseState.error.value)
const initialLoad = ref(false)

const statCards = computed(() => [
  {
    label: 'Members',
    value: String(members.value.length),
    hint: `${activeMembers.value} active`,
    tone: 'brand',
    icon: 'users'
  },
  {
    label: 'Total income',
    value: formatMoney(totalIncome.value),
    hint: `${income.value.length} ${income.value.length === 1 ? 'entry' : 'entries'}`,
    tone: 'brand',
    icon: 'income'
  },
  {
    label: 'Total expense',
    value: formatMoney(totalExpense.value),
    hint: `${expense.value.length} ${expense.value.length === 1 ? 'entry' : 'entries'}`,
    tone: 'accent',
    icon: 'expense'
  },
  {
    label: 'Balance',
    value: formatMoney(netBalance.value),
    hint: netBalance.value < 0 ? 'Deficit · expense exceeds income' : 'Income minus expense',
    tone: netBalance.value < 0 ? 'accent' : 'info',
    icon: 'wallet'
  }
] as const)

const quickActions: { to: string; title: string; subtitle: string; icon: IconName; tone: string }[] = [
  { to: '/members?new=1', title: 'Add member', subtitle: 'Register a resident', icon: 'users', tone: 'brand' },
  { to: '/income?new=1', title: 'Add income', subtitle: 'Record a collection', icon: 'income', tone: 'brand' },
  { to: '/expense?new=1', title: 'Add expense', subtitle: 'Record a payment', icon: 'expense', tone: 'accent' }
]

onMounted(async () => {
  await Promise.all([membersState.load(), incomeState.load(), expenseState.load()])
  initialLoad.value = true
})
</script>

<template>
  <LoadingState
    v-if="loading || !initialLoad"
    label="Loading dashboard"
    subtitle="Fetching members, income, and expense records"
  />

  <EmptyState
    v-else-if="loadError"
    tone="error"
    title="Couldn't load the dashboard"
    :description="loadError"
  />

  <EmptyState
    v-else-if="!hasSelection && accounts.length"
    icon="calendar"
    title="No account selected"
    description="Choose one or more accounts from the selector above to view the dashboard."
  >
    <button class="btn primary" type="button" @click="selectAllAccounts">
      <AppIcon name="check" :size="16" />
      <span>Select all accounts</span>
    </button>
  </EmptyState>

  <div v-else class="stack">
    <section class="stat-grid" aria-label="Summary">
      <StatCard
        v-for="card in statCards"
        :key="card.label"
        :label="card.label"
        :value="card.value"
        :hint="card.hint"
        :tone="card.tone"
        :icon="card.icon"
      />
    </section>

    <div class="split">
      <section class="card">
        <header class="card-header">
          <div>
            <h2 class="card-title">Recent income</h2>
            <p class="card-subtitle">Latest collection entries</p>
          </div>
          <NuxtLink to="/income" class="link-btn">
            View all
            <AppIcon name="chevronRight" :size="16" />
          </NuxtLink>
        </header>

        <ul v-if="recentIncome.length" class="recent-list">
          <li v-for="entry in recentIncome" :key="`${entry.accountId ?? ''}:${entry.id}`" class="recent-item">
            <span class="recent-icon tone-brand"><AppIcon name="income" :size="16" /></span>
            <div class="recent-copy">
              <strong>{{ entry.source }}</strong>
              <span class="muted">
                {{ entry.category }}<template v-if="isMultiAccount && getAccountLabel(entry.accountId)"> · {{ getAccountLabel(entry.accountId) }}</template> · {{ formatDisplayDate(entry.receivedAt) }}
              </span>
            </div>
            <span class="recent-amount num">+{{ formatMoney(entry.amount) }}</span>
          </li>
        </ul>
        <EmptyState v-else icon="income" title="No income yet" description="Collections you record will show up here." />
      </section>

      <section class="card">
        <header class="card-header">
          <div>
            <h2 class="card-title">Recent expense</h2>
            <p class="card-subtitle">Latest payment entries</p>
          </div>
          <NuxtLink to="/expense" class="link-btn">
            View all
            <AppIcon name="chevronRight" :size="16" />
          </NuxtLink>
        </header>

        <ul v-if="recentExpense.length" class="recent-list">
          <li v-for="entry in recentExpense" :key="`${entry.accountId ?? ''}:${entry.id}`" class="recent-item">
            <span class="recent-icon tone-accent"><AppIcon name="expense" :size="16" /></span>
            <div class="recent-copy">
              <strong>{{ entry.category }}</strong>
              <span class="muted">
                {{ entry.paidTo }}<template v-if="isMultiAccount && getAccountLabel(entry.accountId)"> · {{ getAccountLabel(entry.accountId) }}</template> · {{ formatDisplayDate(entry.paidAt) }}
              </span>
            </div>
            <span class="recent-amount num">−{{ formatMoney(entry.amount) }}</span>
          </li>
        </ul>
        <EmptyState v-else icon="expense" title="No expense yet" description="Payments you record will show up here." />
      </section>
    </div>

    <section class="card">
      <header class="card-header">
        <div>
          <h2 class="card-title">Quick actions</h2>
          <p class="card-subtitle">Jump straight into a new record</p>
        </div>
      </header>

      <div class="quick-actions">
        <NuxtLink
          v-for="action in quickActions"
          :key="action.to"
          :to="action.to"
          class="action-card"
        >
          <span class="action-icon" :class="`tone-${action.tone}`">
            <AppIcon :name="action.icon" :size="20" />
          </span>
          <span class="action-copy">
            <strong>{{ action.title }}</strong>
            <span class="muted">{{ action.subtitle }}</span>
          </span>
          <AppIcon name="chevronRight" class="action-arrow" :size="18" />
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
