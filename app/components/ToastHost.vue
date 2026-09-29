<script setup lang="ts">
const { toasts, dismiss } = useToast()

const iconFor = {
  success: 'check',
  error: 'alert',
  info: 'info'
} as const
</script>

<template>
  <Teleport to="body">
    <div class="toast-host" role="region" aria-label="Notifications">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="`toast-${toast.tone}`"
          :role="toast.tone === 'error' ? 'alert' : 'status'"
        >
          <span class="toast-icon">
            <AppIcon :name="iconFor[toast.tone]" :size="16" />
          </span>
          <p class="toast-message">{{ toast.message }}</p>
          <button class="toast-close" type="button" aria-label="Dismiss notification" @click="dismiss(toast.id)">
            <AppIcon name="close" :size="14" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
