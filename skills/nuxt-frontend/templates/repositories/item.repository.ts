import type { Item, ItemEdit, ListParams, ListRep } from '~/types/api'
import { BaseRepository } from './base.repository'

/**
 * Пример ресурса `item`. Конвенции бэкенда Mechta: путь в единственном числе, update — PUT,
 * страницы с 0.
 */
class ItemRepository extends BaseRepository {
  constructor() {
    super('item')
  }

  async list(params: ListParams & { search?: string } = {}): Promise<ListRep<Item>> {
    return await this.$fetch<ListRep<Item>>(`/${this.resource}`, {
      method: 'GET',
      query: {
        'list_params.page': params.page ?? 0,
        'list_params.page_size': params.page_size ?? 50,
        'search': params.search || undefined,
      },
    })
  }

  async get(id: string): Promise<Item> {
    return await this.$fetch<Item>(`/${this.resource}/${id}`, { method: 'GET' })
  }

  async create(body: ItemEdit): Promise<{ id: string }> {
    return await this.$fetch<{ id: string }>(`/${this.resource}`, { method: 'POST', body })
  }

  async update(id: string, body: ItemEdit): Promise<void> {
    await this.$fetch(`/${this.resource}/${id}`, { method: 'PUT', body })
  }

  async remove(id: string): Promise<void> {
    await this.$fetch(`/${this.resource}/${id}`, { method: 'DELETE' })
  }
}

export const itemRepository = new ItemRepository()
