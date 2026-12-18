# Примеры: репозиторий и composables

## Список: репозиторий + `useItems`

```ts
// app/repositories/item.repository.ts
export class ItemRepository extends BaseRepository {
  constructor() { super('item') }
  async list(params: ListParams) {
    return await this.$fetch<ListRep<Item>>(`/${this.resource}`, { method: 'GET', query: params })
  }
  async get(id: string) {
    return await this.$fetch<Item>(`/${this.resource}/${id}`, { method: 'GET' })
  }
  async remove(id: string) {
    return await this.$fetch<void>(`/${this.resource}/${id}`, { method: 'DELETE' })
  }
}
export const itemRepository = new ItemRepository()

// app/composables/useItems.ts
export function useItems() {
  const route = useRoute()
  const page = computed(() => Number(route.query.page ?? 0))
  // фильтр общий для всех, кто вызвал useItems, — в useState, не в локальном ref
  const search = useState('items.search', () => '')

  // чтение: ключ из всех параметров — смена page или search сама перезапрашивает список
  const { data: items, status, error, refresh } = useLazyAsyncData(
    () => `items-${page.value}-${search.value}`,
    () => itemRepository.list({ page: page.value, page_size: 50, search: search.value }),
    {
      default: () => [] as Item[],
      transform: rep => rep.results,
    },
  )

  // изменение: через useExecutor, затем обновить список
  const removing = useLoading('items.remove')
  async function remove(id: string) {
    await useExecutor({
      request: () => itemRepository.remove(id),
      loadingState: removing,
      showError: true,
      onResult: () => refresh(),
    }).catch(() => {})
  }

  return { items, search, isLoading: computed(() => status.value === 'pending'), error, remove }
}
```

## Карточка: `useItem` + `await` в странице

```ts
// app/composables/useItem.ts — без await, результат как есть
export function useItem(id: MaybeRefOrGetter<string>) {
  return useAsyncData(
    () => `item-${toValue(id)}`,
    () => itemRepository.get(toValue(id)),
  )
}

// app/pages/item/[id].vue — await в setup: данные нужны до рендера (404, заголовок)
const route = useRoute()
const { data: item, error } = await useItem(() => route.params.id as string)
if (error.value?.statusCode === 404)
  throw createError({ statusCode: 404 })
useSeoMeta({ title: () => item.value?.name })
```
