import type { Item, ItemListParams, ListRep } from '~/types/api'
import { BaseRepository } from './base.repository'

/** Пример ресурса API: все адреса `item` — только здесь. */
export class ItemRepository extends BaseRepository {
  constructor() {
    super('item')
  }

  async list(params: ItemListParams) {
    return await this.$fetch<ListRep<Item>>(`/${this.resource}`, { method: 'GET', query: params })
  }

  async get(id: string) {
    return await this.$fetch<Item>(`/${this.resource}/${encodeURIComponent(id)}`, { method: 'GET' })
  }

  async remove(id: string) {
    return await this.$fetch<void>(`/${this.resource}/${encodeURIComponent(id)}`, { method: 'DELETE' })
  }
}

export const itemRepository = new ItemRepository()
