<script setup lang="ts">
const { confirmState, accept, decline } = useConfirmDialog()

const cancelButton = ref<HTMLButtonElement | null>(null)
let lastFocused: HTMLElement | null = null

function onKeydown(event: KeyboardEvent) {
  // Only Escape is global. Enter is left to the focused button so it never
  // confirms a destructive action while Cancel has focus.
  if (confirmState.value.open && event.key === 'Escape') {
    decline()
  }
}

watch(() => confirmState.value.open, async (open) => {
  if (open) {
    lastFocused = document.activeElement as HTMLElement | null
    await nextTick()
    cancelButton.value?.focus()
  } else {
    lastFocused?.focus?.()
    lastFocused = null
  }
})

const iconName = computed(() => (confirmState.value.tone === 'neutral' ? 'info' : 'alert'))

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm">
      <div v-if="confirmState.open" class="confirm-overlay" @click.self="decline">
        <div
          class="confirm-modal"
          :class="`tone-${confirmState.tone}`"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
        >
          <span class="confirm-icon">
            <AppIcon :name="iconName" :size="22" />
          </span>

          <div class="confirm-copy">
            <h2 id="confirm-title">{{ confirmState.title }}</h2>
            <p id="confirm-message">{{ confirmState.message }}</p>
            <p v-if="confirmState.tone === 'danger'" class="confirm-note">This action cannot be undone.</p>
          </div>

          <div class="confirm-actions">
            <button ref="cancelButton" class="btn secondary" type="button" @click="decline">
              {{ confirmState.cancelLabel }}
            </button>
            <button
              class="btn"
              :class="confirmState.tone === 'danger' ? 'danger-solid' : 'primary'"
              type="button"
              @click="accept"
            >
              {{ confirmState.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
