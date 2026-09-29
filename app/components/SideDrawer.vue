<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean
  title: string
  description?: string
  kicker?: string
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: boolean): void
  (event: 'close'): void
}>()

const panel = ref<HTMLElement | null>(null)
const titleId = useId()
let lastFocused: HTMLElement | null = null

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

function close() {
  isOpen.value = false
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isOpen.value) {
    close()
  }
}

watch(isOpen, async (open) => {
  if (!import.meta.client) {
    return
  }

  document.body.classList.toggle('scroll-locked', open)

  if (open) {
    lastFocused = document.activeElement as HTMLElement | null
    await nextTick()
    const firstField = panel.value?.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')
    firstField?.focus({ preventScroll: true })
  } else {
    lastFocused?.focus?.({ preventScroll: true })
    lastFocused = null
  }
})

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.classList.remove('scroll-locked')
})
</script>

<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="isOpen" class="drawer-overlay" @click.self="close">
        <aside
          ref="panel"
          class="drawer"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
        >
          <header class="drawer-header">
            <div class="drawer-heading">
              <p v-if="kicker" class="eyebrow">{{ kicker }}</p>
              <h2 :id="titleId">{{ title }}</h2>
              <p v-if="description" class="muted">{{ description }}</p>
            </div>

            <button class="icon-btn" type="button" aria-label="Close panel" @click="close">
              <AppIcon name="close" />
            </button>
          </header>

          <div class="drawer-body">
            <slot />
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>
