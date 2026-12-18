import { itemRepository } from '~/repositories/item.repository'

/**
 * Одна сущность. Возвращает результат useAsyncData как есть, без await и распаковки —
 * страница сама ждёт его в `<script setup>`, если данные нужны до рендера.
 */
export function useItem(id: MaybeRefOrGetter<string>) {
  return useAsyncData(
    () => `item-${toValue(id)}`,
    () => itemRepository.get(toValue(id)),
  )
}
