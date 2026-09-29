export type ToastTone = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  tone: ToastTone
  message: string
}

let nextId = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export function useToast() {
  const toasts = useState<Toast[]>('app-toasts', () => [])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
    const timer = timers.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.delete(id)
    }
  }

  function show(message: string, tone: ToastTone = 'info', duration = 3500) {
    if (import.meta.server) {
      return
    }

    const id = nextId++
    toasts.value = [...toasts.value, { id, tone, message }].slice(-4)
    timers.set(id, setTimeout(() => dismiss(id), tone === 'error' ? duration * 2 : duration))
  }

  return {
    toasts,
    dismiss,
    success: (message: string) => show(message, 'success'),
    error: (message: string) => show(message, 'error'),
    info: (message: string) => show(message, 'info')
  }
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.') {
  return err instanceof Error && err.message ? err.message : fallback
}
