<script setup lang="ts">
import type { IconName } from '~/utils/icons'
import { formatDisplayDate } from '~/utils/formatDate'
import { bootstrapDefaultAccount } from '~/utils/bootstrapDefaultAccount'

const route = useRoute()
const router = useRouter()
const { user, signOut } = useAuth()

async function handleSignOut() {
  await signOut()
  router.push('/login')
}

const titleMap: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Overview of members, income, and expense'
  },
  '/members': {
    title: 'Members',
    subtitle: 'Track residents and their annual dues'
  },
  '/income': {
    title: 'Income',
    subtitle: 'Record collections and subscription payments'
  },
  '/expense': {
    title: 'Expense',
    subtitle: 'Record household spending and bills'
  },
  '/accounts': {
    title: 'Accounts',
    subtitle: 'Manage yearly cycles and switch between them'
  }
}

const pageMeta = computed(() => titleMap[route.path] ?? {
  title: 'Sharkhal Bari Finance',
  subtitle: 'Manage your records from one place'
})

useHead(() => ({ title: pageMeta.value.title }))

const today = formatDisplayDate(new Date())
const { isDark, toggleTheme } = useThemeMode()

const { items: accounts, load: loadAccounts } = useAccounts()
const { activeAccountId, setActiveAccount } = useActiveAccount()
const nuxtApp = useNuxtApp()

const activeAccount = computed(() => accounts.value.find((account) => account.id === activeAccountId.value))

const userInitials = computed(() => {
  const email = user.value?.email
  return email ? email.slice(0, 2).toUpperCase() : 'SB'
})

onMounted(async () => {
  await loadAccounts()

  const firestore = nuxtApp.$firestore
  if (firestore && accounts.value.length === 0) {
    const createdId = await bootstrapDefaultAccount(firestore)
    if (createdId) {
      setActiveAccount(createdId)
      return
    }
  }

  if (!activeAccountId.value) {
    const active = accounts.value.find((account) => account.isActive)
    if (active) {
      setActiveAccount(active.id)
    }
  }
})

function handleAccountChange(event: Event) {
  const id = (event.target as HTMLSelectElement).value
  setActiveAccount(id || null)
}

// Off-canvas navigation for tablet and mobile widths.
const navOpen = ref(false)

function closeNav() {
  navOpen.value = false
}

watch(() => route.fullPath, closeNav)

watch(navOpen, (open) => {
  if (import.meta.client) {
    document.body.classList.toggle('nav-locked', open)
  }
})

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && navOpen.value) {
    closeNav()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.classList.remove('nav-locked')
})

const navItems: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/members', label: 'Members', icon: 'users' },
  { to: '/income', label: 'Income', icon: 'income' },
  { to: '/expense', label: 'Expense', icon: 'expense' },
  { to: '/accounts', label: 'Accounts', icon: 'calendar' }
]
</script>

<template>
  <div class="app-shell" :class="{ 'nav-open': navOpen }">
    <header class="topbar">
      <button
        class="icon-btn"
        type="button"
        aria-label="Open navigation"
        aria-controls="app-sidebar"
        :aria-expanded="navOpen"
        @click="navOpen = true"
      >
        <AppIcon name="menu" />
      </button>

      <NuxtLink to="/" class="brand compact">
        <span class="brand-mark"><AppIcon name="leaf" :size="18" /></span>
        <span class="brand-name">Sharkhal Bari</span>
      </NuxtLink>

      <button
        class="icon-btn"
        type="button"
        :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="toggleTheme"
      >
        <ClientOnly>
          <AppIcon :name="isDark ? 'sun' : 'moon'" />
          <template #fallback><AppIcon name="moon" /></template>
        </ClientOnly>
      </button>
    </header>

    <div class="sidebar-scrim" aria-hidden="true" @click="closeNav" />

    <aside id="app-sidebar" class="sidebar" aria-label="Main navigation">
      <div class="sidebar-head">
        <NuxtLink to="/" class="brand">
          <span class="brand-mark"><AppIcon name="leaf" :size="20" /></span>
          <span class="brand-copy">
            <span class="brand-name">Sharkhal Bari</span>
            <span class="brand-sub">Household finance</span>
          </span>
        </NuxtLink>

        <button class="icon-btn sidebar-close" type="button" aria-label="Close navigation" @click="closeNav">
          <AppIcon name="close" />
        </button>
      </div>

      <nav class="nav">
        <p class="nav-heading">Menu</p>
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          exact-active-class="active"
        >
          <AppIcon :name="item.icon" />
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <div class="sidebar-foot">
        <div class="profile">
          <ClientOnly>
            <span class="avatar" aria-hidden="true">{{ userInitials }}</span>
            <span class="profile-copy">
              <strong>Sharkhal Bari</strong>
              <span class="muted" :title="user?.email ?? undefined">{{ user?.email ?? 'Finance manager' }}</span>
            </span>
          </ClientOnly>
          <button class="icon-btn subtle" type="button" title="Sign out" aria-label="Sign out" @click="handleSignOut">
            <AppIcon name="logout" />
          </button>
        </div>
      </div>
    </aside>

    <main class="main">
      <header class="page-header">
        <div class="page-heading">
          <p class="eyebrow">
            <ClientOnly fallback="Account">
              {{ activeAccount ? `Account · ${activeAccount.label}` : 'No account selected' }}
            </ClientOnly>
          </p>
          <h1 class="page-title">{{ pageMeta.title }}</h1>
          <p class="page-subtitle">{{ pageMeta.subtitle }}</p>
        </div>

        <div class="page-tools">
          <label class="select-chip">
            <AppIcon name="calendar" :size="16" />
            <span class="sr-only">Active account</span>
            <ClientOnly>
              <select :value="activeAccountId ?? ''" @change="handleAccountChange">
                <option value="" disabled>Select account</option>
                <option v-for="account in accounts" :key="account.id" :value="account.id">
                  {{ account.label }}
                </option>
              </select>
              <template #fallback><select disabled><option>Loading…</option></select></template>
            </ClientOnly>
          </label>
          <span class="chip date-chip">{{ today }}</span>
          <button
            class="icon-btn theme-toggle"
            type="button"
            :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
            @click="toggleTheme"
          >
            <ClientOnly>
          <AppIcon :name="isDark ? 'sun' : 'moon'" />
          <template #fallback><AppIcon name="moon" /></template>
        </ClientOnly>
          </button>
        </div>
      </header>

      <div class="page-body">
        <slot />
      </div>
    </main>
  </div>

  <ConfirmDialog />
  <ToastHost />
</template>
