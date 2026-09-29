<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Sign in' })

const { user, signIn } = useAuth()
const router = useRouter()

if (user.value) {
  await router.replace('/')
}

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

async function handleSubmit() {
  error.value = ''
  loading.value = true

  try {
    await signIn(email.value.trim(), password.value)
    await router.replace('/')
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      error.value = 'Incorrect email or password.'
    } else if (code === 'auth/too-many-requests') {
      error.value = 'Too many attempts. Please wait a moment and try again.'
    } else if (code === 'auth/network-request-failed') {
      error.value = 'Network error. Check your connection and try again.'
    } else {
      error.value = 'Sign in failed. Please try again.'
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-shell">
    <main class="login-card">
      <div class="brand">
        <span class="brand-mark"><AppIcon name="leaf" :size="20" /></span>
        <span class="brand-copy">
          <span class="brand-name">Sharkhal Bari</span>
          <span class="brand-sub">Household finance</span>
        </span>
      </div>

      <div class="login-heading">
        <h1>Welcome back</h1>
        <p class="muted">Sign in to manage members, income, and expense.</p>
      </div>

      <div v-if="error" class="alert alert-error" role="alert">
        <AppIcon name="alert" :size="18" />
        <span>{{ error }}</span>
      </div>

      <form class="form" @submit.prevent="handleSubmit">
        <div class="field">
          <label for="login-email">Email</label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
            inputmode="email"
            required
          >
        </div>

        <div class="field">
          <label for="login-password">Password</label>
          <div class="input-affix trailing">
            <input
              id="login-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="••••••••"
              autocomplete="current-password"
              required
            >
            <button
              class="affix-btn"
              type="button"
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
              :aria-pressed="showPassword"
              @click="showPassword = !showPassword"
            >
              <AppIcon :name="showPassword ? 'eyeOff' : 'eye'" :size="18" />
            </button>
          </div>
        </div>

        <button class="btn primary block lg" type="submit" :disabled="loading">
          <span v-if="loading" class="btn-spinner" aria-hidden="true" />
          {{ loading ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
    </main>
  </div>
</template>
