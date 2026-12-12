<script setup lang="ts">
import type { IncomeRecord, MemberRecord } from '~/types/finance'
import { confirmDelete } from '~/utils/confirmDelete'
import { downloadCsv } from '~/utils/exportCsv'
import { todayIso } from '~/utils/formatDate'
import { formatMoney } from '~/utils/formatMoney'

const {
  items: members,
  load: loadMembers,
  createOne,
  updateOne,
  removeOne,
  pending: membersPending,
  error: membersError
} = useCollectionApi<MemberRecord>('members')
const {
  items: incomeItems,
  load: loadIncome,
  pending: incomePending,
  error: incomeError
} = useCollectionApi<IncomeRecord>('income')
const { items: accounts } = useAccounts()
const {
  hasSelection,
  isMultiAccount,
  selectedAccounts,
  getAccountLabel,
  getDefaultWriteAccountId,
  selectAllAccounts
} = useActiveAccount()

const formKey = ref(0)
const saving = ref(false)
const editing = ref<MemberRecord | null>(null)
const targetAccountId = ref('')
const drawerOpen = ref(false)
const initialLoad = ref(false)
const search = ref('')
const toast = useToast()
const route = useRoute()
const router = useRouter()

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
  return 'Contact details and annual dues'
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

  await Promise.all([loadMembers(), loadIncome()])
  initialLoad.value = true
})

function normalizeName(value?: string | null) {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function memberScopeKey(accountId?: string | null, name?: string | null) {
  const normalized = normalizeName(name)
  return normalized ? `${accountId ?? ''}::${normalized}` : ''
}

const memberNameSet = computed(() => new Set(
  members.value
    .map((member) => memberScopeKey(member.accountId, member.name))
    .filter(Boolean)
))

function isSubscriptionIncome(entry: IncomeRecord) {
  const sourceKey = memberScopeKey(entry.accountId, entry.memberName || entry.source)

  return Boolean(
    entry.memberName ||
    (entry.annualDue ?? 0) > 0 ||
    normalizeName(entry.category).includes('annual') ||
    (sourceKey && memberNameSet.value.has(sourceKey))
  )
}

const paymentSummaryByMember = computed(() => {
  const summaries = new Map<string, { annualFee: number; paidAmount: number }>()

  for (const entry of incomeItems.value) {
    if (!isSubscriptionIncome(entry)) {
      continue
    }

    const key = memberScopeKey(entry.accountId, entry.memberName || entry.source)
    if (!key) {
      continue
    }

    const current = summaries.get(key) ?? { annualFee: 0, paidAmount: 0 }
    current.paidAmount += Number(entry.amount) || 0
    current.annualFee = Math.max(current.annualFee, Number(entry.annualDue) || 0)
    summaries.set(key, current)
  }

  return summaries
})

function getMemberPaymentSummary(member: MemberRecord) {
  const key = memberScopeKey(member.accountId, member.name)
  const summary = key ? paymentSummaryByMember.value.get(key) : undefined
  const annualFee = member.annualDue ?? summary?.annualFee ?? 0
  const paidAmount = summary?.paidAmount ?? member.paidAmount ?? 0
  const due = annualFee > 0 ? Math.max(annualFee - paidAmount, 0) : (member.monthlyDue ?? 0)
  const status = annualFee > 0 ? (due <= 0 ? 'Paid' : 'Due') : 'No fee'

  return {
    annualFee,
    paidAmount,
    due,
    status
  }
}

function formatContact(member: MemberRecord) {
  return [member.phone, member.email].filter(Boolean).join(' | ')
}

function cloneMember(member: MemberRecord): MemberRecord {
  return {
    ...member,
    monthlyPayments: member.monthlyPayments ? [...member.monthlyPayments] : undefined
  }
}

function getEditValues(member: MemberRecord) {
  const summary = getMemberPaymentSummary(member)

  return {
    ...cloneMember(member),
    annualDue: summary.annualFee || member.annualDue || 0,
    paidAmount: summary.paidAmount || member.paidAmount || 0
  }
}

const memberRows = computed(() => members.value.map((member) => ({
  member,
  summary: getMemberPaymentSummary(member)
})))

const filteredRows = computed(() => {
  const query = normalizeName(search.value)
  if (!query) {
    return memberRows.value
  }

  return memberRows.value.filter(({ member }) =>
    normalizeName(member.name).includes(query) || (member.phone ?? '').includes(query)
  )
})

const totals = computed(() => memberRows.value.reduce(
  (acc, { member, summary }) => {
    acc.due += summary.due
    acc.paid += summary.paidAmount
    if (member.status === 'active') acc.active += 1
    if (summary.status === 'Paid') acc.fullyPaid += 1
    return acc
  },
  { due: 0, paid: 0, active: 0, fullyPaid: 0 }
))

function statusTone(status: string) {
  if (status === 'Paid') return 'success'
  if (status === 'Due') return 'warning'
  return 'neutral'
}

const editingValues = computed(() => (editing.value ? getEditValues(editing.value) : undefined))

function exportMembersCsv() {
  const includeAccount = isMultiAccount.value
  const headers = includeAccount
    ? ['Account', 'Name', 'Contact', 'Annual Fee', 'Paid', 'Due']
    : ['Name', 'Contact', 'Annual Fee', 'Paid', 'Due']

  const rows = memberRows.value.map(({ member, summary }) => {
    const baseRow = [
      member.name,
      formatContact(member),
      summary.annualFee || '',
      summary.paidAmount || '',
      summary.due
    ]
    return includeAccount ? [getAccountLabel(member.accountId), ...baseRow] : baseRow
  })

  downloadCsv(`members-${todayIso()}.csv`, headers, rows)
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

function openEditDrawer(member: MemberRecord) {
  editing.value = cloneMember(member)
  targetAccountId.value = member.accountId ?? ''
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
      toast.success('Member updated.')
    } else {
      await createOne(payload, targetAccountId.value || undefined)
      toast.success('Member added.')
    }

    closeDrawer()
  } catch (err) {
    toast.error(errorMessage(err, 'Could not save member. Please try again.'))
  } finally {
    saving.value = false
  }
}

async function handleDelete(member: MemberRecord) {
  if (!(await confirmDelete(`Delete ${member.name}?`))) {
    return
  }

  try {
    await removeOne(member.id, member.accountId)
    toast.success('Member deleted.')
    if (editing.value?.id === member.id && editing.value?.accountId === member.accountId) {
      closeDrawer()
    }
  } catch (err) {
    toast.error(errorMessage(err, 'Could not delete member. Please try again.'))
  }
}

const hasError = computed(() => membersError.value || incomeError.value)
const loading = computed(() => membersPending.value || incomePending.value)
</script>

<template>
  <div class="stack">
    <section class="stat-grid" aria-label="Members summary">
      <StatCard
        label="Members"
        :value="String(members.length)"
        :hint="`${totals.active} active`"
        icon="users"
      />
      <StatCard
        label="Fully paid"
        :value="String(totals.fullyPaid)"
        :hint="`of ${members.length} members`"
        icon="check"
        tone="info"
      />
      <StatCard
        label="Collected"
        :value="formatMoney(totals.paid)"
        hint="Subscription payments"
        icon="income"
        tone="neutral"
      />
      <StatCard
        label="Outstanding"
        :value="formatMoney(totals.due)"
        hint="Still to collect"
        icon="wallet"
        tone="accent"
      />
    </section>

    <section class="card">
      <header class="card-header">
        <div>
          <h2 class="card-title">Member list</h2>
          <p class="card-subtitle">Household members and their dues</p>
        </div>
        <div class="header-actions">
          <button class="btn secondary" type="button" :disabled="!members.length" @click="exportMembersCsv">
            <AppIcon name="download" :size="16" />
            <span>CSV</span>
          </button>
          <button class="btn primary" type="button" @click="openAddDrawer">
            <AppIcon name="plus" :size="16" />
            <span>Add member</span>
          </button>
        </div>
      </header>

      <div class="filter-bar">
        <div class="field grow">
          <label for="member-search">Search</label>
          <div class="input-affix">
            <span class="affix" aria-hidden="true"><AppIcon name="search" :size="16" /></span>
            <input
              id="member-search"
              v-model="search"
              type="search"
              placeholder="Name or phone…"
              autocomplete="off"
            >
          </div>
        </div>
        <button v-if="search" class="btn ghost" type="button" @click="search = ''">
          Clear
        </button>
      </div>

      <LoadingState
        v-if="loading || !initialLoad"
        label="Loading members"
        subtitle="Fetching the latest records"
      />
      <EmptyState v-else-if="hasError" tone="error" title="Couldn't load members" :description="hasError" />
      <EmptyState
        v-else-if="!hasSelection && accounts.length"
        icon="calendar"
        title="No account selected"
        description="Choose one or more accounts from the selector above to view members."
      >
        <button class="btn primary" type="button" @click="selectAllAccounts">
          <AppIcon name="check" :size="16" />
          <span>Select all accounts</span>
        </button>
      </EmptyState>
      <div v-else-if="filteredRows.length" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th v-if="isMultiAccount" scope="col">Account</th>
              <th scope="col">Contact</th>
              <th scope="col">Status</th>
              <th scope="col" class="num">Paid</th>
              <th scope="col" class="num">Due</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="{ member, summary } in filteredRows" :key="`${member.accountId ?? ''}:${member.id}`">
              <td class="cell-primary">
                <strong>{{ member.name }}</strong>
                <span v-if="member.address" class="muted">{{ member.address }}</span>
              </td>
              <td v-if="isMultiAccount" data-label="Account" class="nowrap">
                <span class="account-tag">{{ getAccountLabel(member.accountId) || '—' }}</span>
              </td>
              <td data-label="Contact">
                <span class="cell-stack">
                  <a v-if="member.phone" :href="`tel:${member.phone}`" class="text-link">{{ member.phone }}</a>
                  <span v-if="member.email" class="muted">{{ member.email }}</span>
                  <span v-if="!member.phone && !member.email" class="muted">—</span>
                </span>
              </td>
              <td data-label="Status">
                <span class="badge" :class="`badge-${statusTone(summary.status)}`">
                  {{ summary.status }}
                </span>
              </td>
              <td data-label="Paid" class="num">
                <span class="cell-stack">
                  <span>{{ formatMoney(summary.paidAmount) }}</span>
                  <span v-if="summary.annualFee" class="muted">of {{ formatMoney(summary.annualFee) }}</span>
                </span>
              </td>
              <td data-label="Due" class="num"><strong>{{ formatMoney(summary.due) }}</strong></td>
              <td class="cell-actions">
                <div class="row-actions">
                  <button class="btn sm ghost" type="button" @click="openEditDrawer(member)">
                    <AppIcon name="edit" :size="15" />
                    <span>Edit</span>
                  </button>
                  <button class="btn sm danger" type="button" @click="handleDelete(member)">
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
        v-else-if="search"
        icon="search"
        title="No matching members"
        :description="`No member name or phone matches “${search}”.`"
      >
        <button class="btn secondary" type="button" @click="search = ''">Clear search</button>
      </EmptyState>
      <EmptyState v-else icon="users" title="No members yet" description="Add the first household member to start tracking dues.">
        <button class="btn primary" type="button" @click="openAddDrawer">
          <AppIcon name="plus" :size="16" />
          <span>Add member</span>
        </button>
      </EmptyState>
    </section>
  </div>

  <SideDrawer
    v-model="drawerOpen"
    :kicker="editing ? 'Edit record' : 'New record'"
    :title="editing ? 'Edit member' : 'Add member'"
    :description="drawerDescription"
    @close="resetForm"
  >
    <div v-if="showDrawerAccountPicker" class="field drawer-account-field">
      <label for="member-target-account">Account</label>
      <select id="member-target-account" v-model="targetAccountId" required>
        <option v-for="account in writeAccountOptions" :key="account.id" :value="account.id">
          {{ account.label }}
        </option>
      </select>
    </div>

    <MemberForm
      :key="formKey"
      :initial-values="editingValues"
      :busy="saving"
      :submit-label="editing ? 'Update member' : 'Add member'"
      @submit="handleSubmit"
      @cancel="closeDrawer"
    />
  </SideDrawer>
</template>
