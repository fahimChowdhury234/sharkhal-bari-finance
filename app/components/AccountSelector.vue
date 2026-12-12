<script setup lang="ts">
import type { Account } from '~/types/finance'

const route = useRoute()
const { items: accounts, pending } = useAccounts()
const {
  activeAccountId,
  selectedAccountIds,
  selectedAccounts,
  isAllSelected,
  isPartiallySelected,
  selectionLabel,
  toggleAccount,
  toggleAllAccounts,
  setActiveAccount,
  isAccountSelected
} = useActiveAccount()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)

const triggerTooltip = computed(() => {
  if (selectedAccounts.value.length === 0) {
    return 'Select one or more accounts'
  }

  return selectedAccounts.value.map((account) => account.label).join(', ')
})

const footerStatus = computed(() => {
  const total = accounts.value.length
  const count = selectedAccountIds.value.length

  if (total === 0) {
    return 'No accounts'
  }

  if (count === 0) {
    return 'None selected'
  }

  if (isAllSelected.value) {
    return total === 1 ? '1 of 1 selected' : `All ${total} selected`
  }

  return `${count} of ${total} selected`
})

function toggleOpen() {
  open.value = !open.value
}

function close(restoreFocus = false) {
  if (!open.value) {
    return
  }

  open.value = false
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus())
  }
}

function selectOnly(account: Account) {
  setActiveAccount(account.id)
  close(true)
}

function handleDocumentClick(event: MouseEvent) {
  if (!open.value || !rootRef.value) {
    return
  }

  const target = event.target as Node | null
  if (target && !rootRef.value.contains(target)) {
    close()
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.stopPropagation()
    close(true)
  }
}

watch(() => route.fullPath, () => close())

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentClick)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleDocumentClick)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div ref="rootRef" class="account-selector" :class="{ 'is-open': open }">
    <ClientOnly>
      <button
        ref="triggerRef"
        type="button"
        class="select-chip account-selector-trigger"
        :title="triggerTooltip"
        aria-haspopup="dialog"
        :aria-expanded="open"
        aria-controls="account-selector-popover"
        @click="toggleOpen"
      >
        <AppIcon name="calendar" :size="16" />
        <span class="account-selector-label">{{ selectionLabel }}</span>
        <span class="account-selector-caret" aria-hidden="true" />
      </button>

      <template #fallback>
        <button type="button" class="select-chip account-selector-trigger" disabled>
          <AppIcon name="calendar" :size="16" />
          <span class="account-selector-label">Loading…</span>
          <span class="account-selector-caret" aria-hidden="true" />
        </button>
      </template>
    </ClientOnly>

    <Transition name="popover">
      <div
        v-if="open"
        id="account-selector-popover"
        class="account-popover"
        role="dialog"
        aria-label="Select accounts"
      >
        <div v-if="pending && !accounts.length" class="account-popover-empty">
          Loading accounts…
        </div>

        <template v-else-if="accounts.length">
          <div class="account-popover-section">
            <label class="account-option account-option-all" :class="{ 'is-selected': isAllSelected }">
              <input
                type="checkbox"
                :checked="isAllSelected"
                :indeterminate.prop="isPartiallySelected"
                @change="toggleAllAccounts"
              >
              <span class="account-option-copy">
                <strong>All accounts</strong>
                <span class="muted">Combine data from all {{ accounts.length }} {{ accounts.length === 1 ? 'account' : 'accounts' }}</span>
              </span>
              <span class="account-count-pill">{{ accounts.length }}</span>
            </label>
          </div>

          <div class="account-popover-list" role="group" aria-label="Available accounts">
            <div
              v-for="account in accounts"
              :key="account.id"
              class="account-option-row"
              :class="{ 'is-selected': isAccountSelected(account.id) }"
            >
              <label class="account-option">
                <input
                  type="checkbox"
                  :checked="isAccountSelected(account.id)"
                  @change="toggleAccount(account.id)"
                >
                <span class="account-option-copy">
                  <strong>{{ account.label }}</strong>
                  <span v-if="account.isActive" class="muted">Default account</span>
                </span>
              </label>

              <button
                v-if="activeAccountId !== account.id"
                type="button"
                class="account-only-btn"
                :aria-label="`Switch to ${account.label} only`"
                @click="selectOnly(account)"
              >
                Only
              </button>
            </div>
          </div>

          <div class="account-popover-foot">
            <span class="muted account-popover-status">{{ footerStatus }}</span>
            <div class="account-popover-actions">
              <NuxtLink to="/accounts" class="account-manage-link" @click="close()">
                Manage
              </NuxtLink>
              <button type="button" class="btn sm secondary" @click="close(true)">
                Done
              </button>
            </div>
          </div>
        </template>

        <div v-else class="account-popover-empty">
          <p>No accounts yet.</p>
          <NuxtLink to="/accounts" class="btn sm primary" @click="close()">
            Create account
          </NuxtLink>
        </div>
      </div>
    </Transition>
  </div>
</template>
