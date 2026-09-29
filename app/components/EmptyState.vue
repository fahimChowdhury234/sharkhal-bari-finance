<script setup lang="ts">
import type { IconName } from '~/utils/icons'

withDefaults(defineProps<{
  title: string
  description?: string
  icon?: IconName
  tone?: 'neutral' | 'error'
}>(), {
  description: '',
  icon: 'info',
  tone: 'neutral'
})
</script>

<template>
  <div class="empty-state" :class="`tone-${tone}`" :role="tone === 'error' ? 'alert' : undefined">
    <span class="empty-icon">
      <AppIcon :name="tone === 'error' ? 'alert' : icon" :size="22" />
    </span>
    <strong>{{ title }}</strong>
    <p v-if="description" class="muted">{{ description }}</p>
    <div v-if="$slots.default" class="empty-actions">
      <slot />
    </div>
  </div>
</template>
