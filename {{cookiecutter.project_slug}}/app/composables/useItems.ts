import type { Item } from '~/types/api'
import { itemRepository } from '~/repositories/item.repository'

/**
 * Список сущностей: чтение — useLazyAsyncData (ключ из всех параметров, смена page/search
 * перезапрашивает сама), удаление — useExecutor + refresh().
 */
export function useItems() {
  const route = useRoute()
  const page = computed(() => Number(route.query.page ?? 0))
  // фильтр общий для всех, кто вызвал useItems, — в useState, не в локальном ref
  const search = useState('items.search', () => '')

  // list
  const { data: items, status, error, refresh } = useLazyAsyncData(
    () => `items-${page.value}-${search.value}`,
    () => itemRepository.list({ page: page.value, page_size: 50, search: search.value || undefined }),
    {
      default: () => [] as Item[],
      transform: rep => rep.results,
    },
  )

  // remove
  const removing = useLoading('items.remove')
  async function remove(id: string) {
    await useExecutor({
      request: () => itemRepository.remove(id),
      loadingState: removing,
      showError: true,
      onResult: () => refresh(),
    }).catch(() => {})
  }

  return {
    items,
    search,
    isLoading: computed(() => status.value === 'pending'),
    isRemoving: removing.isLoading,
    error,
    remove,
  }
}
