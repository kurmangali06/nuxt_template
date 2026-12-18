export interface LoadingService {
  isLoading: ComputedRef<boolean>
  startLoading: () => void
  stopLoading: () => void
}

/**
 * Счётчик загрузок: идёт, пока не завершились все запущенные запросы.
 * С `key` — общий для всех компонентов (useState), без — свой у каждого вызова.
 */
export function useLoading(key?: string): LoadingService {
  const count = key
    ? useState(`loading.${key}`, () => 0)
    : ref(0)
  return {
    isLoading: computed(() => count.value > 0),
    startLoading: () => {
      count.value += 1
    },
    stopLoading: () => {
      if (count.value > 0)
        count.value -= 1
    },
  }
}
