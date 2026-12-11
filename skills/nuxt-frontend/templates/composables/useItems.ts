import type { Item } from '~/types/api'
import { itemRepository } from '~/repositories/item.repository'

/** Пример composable сущности: состояние списка общее для страниц (useState), запросы — через useExecutor. */
export function useItems() {
  const items = useState<Item[]>('items.list', () => [])
  const total = useState('items.total', () => 0)
  const loading = useLoading('items')

  async function load(search = '') {
    await useExecutor({
      request: () => itemRepository.list({ page: 0, page_size: 50, search }),
      loadingState: loading,
      showError: true,
      onResult: (rep) => {
        items.value = rep.results
        total.value = Number(rep.pagination_info?.total_count ?? rep.results.length)
      },
    }).catch(() => {})
  }

  async function remove(id: string) {
    await useExecutor({
      request: () => itemRepository.remove(id),
      loadingState: loading,
      showError: true,
      onResult: () => {
        items.value = items.value.filter(i => i.id !== id)
      },
    })
  }

  return { items, total, isLoading: loading.isLoading, load, remove }
}
