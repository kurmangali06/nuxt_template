# Большой проект (как mechta-site) — FSD

```
app/
  pages/                       тонкие: собирают widgets, читают route, SEO
  layouts/  middleware/
  plugins/fetch/               тот же $api, что в маленьком (index.ts + interceptors/)
  widgets/<area>/<Widget>/     крупные блоки страницы из features + entities
  features/<area>/<feature>/   действие пользователя: ui/ + model/ (добавить в корзину, фильтр)
  entities/<entity>/
    api/<entity>.repository.ts все URL сущности
    model/<entity>.dto.ts      типы ответа
    model/<entity>.service.ts  useXxxService(): useExecutor + useLoading + состояние
    ui/                        компоненты сущности (карточка, бейдж)
    index.ts                   публичный API сущности
  shared/
    api/base.repository.ts     BaseRepository (+ Base<Other>Repository для других API)
    api/useExecutor.ts         обёртка запроса
    lib/composables/useLoading.ts
    model/                     общие DTO (пагинация, ошибки)
    ui/  lib/  store/  types/
```

**Импорты только вниз:** `pages → widgets → features → entities → shared`.
- NEVER: импорт вверх (entity из feature — можно; feature из entity — нет).
- NEVER: entity импортирует другую entity напрямую; через её `index.ts` и только если без этого никак.
- Снаружи сущности импортировать из `~/entities/<x>` (index.ts), не из её внутренних файлов.

**Несколько API** (основной, SEO, бандлы) — по одному инстансу в `plugins/fetch/index.ts`
(`provide: { api, apiSeo, apiBundle }`) и по базовому классу на каждый
(`BaseRepository`, `BaseSeoRepository`, …) в `shared/api/base.repository.ts`.

**SSR** (если включён):
- на сервере `baseURL` может быть внутренним (`serverApiBase`), куки входящего запроса —
  `useRequestHeaders(['cookie'])`;
- NEVER: кэш в модульной переменной на сервере без привязки к запросу — данные одного пользователя
  уйдут другому (привязывать к `nuxtApp` через `WeakMap`);
- `useAsyncData` на страницах для данных первого рендера, вызывая сервис сущности.

## Пример сущности

```ts
// entities/brand/api/brand.repository.ts
export class BrandRepository extends BaseRepository {
  constructor() { super('brand') }
  async get(slug: string): Promise<Brand> {
    return await this.$fetch<Brand>(`/${this.resource}/${slug}`, { method: 'GET' })
  }
}
export const brandRepository = new BrandRepository()

// entities/brand/model/brand.service.ts
export function useBrandService() {
  const loading = useLoading()
  const get = (slug: string) => useExecutor({ request: () => brandRepository.get(slug), loadingState: loading })
  return { isLoading: loading.isLoading, get }
}

// entities/brand/index.ts
export type { Brand } from './model/brand.dto'
export { useBrandService } from './model/brand.service'
```
