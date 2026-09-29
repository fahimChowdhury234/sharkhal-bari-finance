<script setup lang="ts">
import type { IconName } from '~/utils/icons'

withDefaults(defineProps<{
  label: string
  value: string
  hint?: string
  icon: IconName
  tone?: 'brand' | 'accent' | 'info' | 'neutral'
}>(), {
  hint: '',
  tone: 'brand'
})
</script>

<template>
  <article class="stat" :class="`tone-${tone}`">
    <span class="stat-icon">
      <AppIcon :name="icon" :size="20" />
    </span>
    <div class="stat-copy">
      <p class="stat-label">{{ label }}</p>
      <p class="stat-value">{{ value }}</p>
      <p v-if="hint" class="stat-hint">{{ hint }}</p>
    </div>
  </article>
</template>
