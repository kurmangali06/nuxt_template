# Маленький проект (как superapp-shell/apps/shell)

Стандартные папки Nuxt 4 — **плюс две вещи**: `app/repositories/` и `app/plugins/fetch/`.
Никаких `entities/features/widgets`.

```
app/
  app.vue  app.config.ts  error.vue
  assets/css/main.css
  layouts/default.vue
  pages/                         тонкие: разметка + вызов composable
  components/                    PascalCase, префикс по сущности: ItemCard.vue, ItemForm.vue
  composables/
    useExecutor.ts               обёртка запроса (templates/)
    useLoading.ts                счётчик загрузки (templates/)
    useItems.ts                  состояние и действия сущности → repository через useExecutor
  repositories/
    base.repository.ts           $fetch → useNuxtApp().$api
    item.repository.ts           все URL сущности item
  plugins/
    00.app-config.client.ts      (если настройки стенда приходят с сервера — /config.js)
    fetch/
      index.ts                   $fetch.create → provide('api')
      interceptors/auth.ts       токен, 401
      interceptors/error.ts      лог в dev
      interceptors/types.ts      ApiFetchContext
  middleware/auth.global.ts
  types/api.ts                   ApiError, ApiErrorBody, ListRep, DTO сущностей
  utils/                         чистые функции без Nuxt (формат дат, url)
```

Правила:
- Один файл репозитория на ресурс API (`<resource>.repository.ts`), один composable на сущность (`useXxx.ts`).
- Компонент не импортирует репозиторий — только composable.
- Общее состояние между страницами — `useState('<entity>.<field>')` внутри composable.
- `utils/` и `types/` автоимпортируются; репозитории импортировать явно (`~/repositories/...`).

## Пример

```ts
// app/composables/useItems.ts
import type { Item } from '~/types/api'
import { itemRepository } from '~/repositories/item.repository'

export function useItems() {
  const items = useState<Item[]>('items.list', () => [])
  const loading = useLoading('items')

  async function load() {
    await useExecutor({
      request: () => itemRepository.list({ page: 0, page_size: 50 }),
      loadingState: loading,
      showError: true,
      onResult: rep => { items.value = rep.results },
    }).catch(() => {})
  }

  return { items, isLoading: loading.isLoading, load }
}
```

## Рост
Когда сущностей стало >7 или над разными разделами работают параллельно — переход на large.md:
`repositories/x.repository.ts` → `entities/x/api/`, `composables/useX.ts` → `entities/x/model/x.service.ts`,
компоненты сущности → `entities/x/ui/`, сценарии → `features/`. Плагин fetch не меняется.
