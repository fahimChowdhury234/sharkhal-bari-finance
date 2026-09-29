<script setup lang="ts">
import { icons, type IconName } from '~/utils/icons'

const props = withDefaults(defineProps<{
  name: IconName
  size?: number
}>(), {
  size: 18
})

const markup = computed(() => icons[props.name])
</script>

<template>
  <svg
    class="icon"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    aria-hidden="true"
    focusable="false"
    v-html="markup"
  />
</template>
