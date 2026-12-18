<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-xl font-semibold">
        Элементы
      </h1>
      <UInput
        v-model="search"
        icon="i-lucide-search"
        placeholder="Поиск"
      />
    </div>

    <UAlert
      v-if="error"
      color="error"
      icon="i-lucide-circle-alert"
      :title="errorText"
    />

    <UTable
      :data="items"
      :columns="columns"
      :loading="isLoading"
      empty="Ничего не найдено"
    >
      <template #actions-cell="{ row }">
        <UButton
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          :loading="isRemoving"
          aria-label="Удалить"
          @click="remove(row.original.id)"
        />
      </template>
    </UTable>
  </div>
</template>

<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { Item } from '~/types/api'

const { items, search, isLoading, isRemoving, error, remove } = useItems()

const columns: TableColumn<Item>[] = [
  { accessorKey: 'name', header: 'Название' },
  { accessorKey: 'created_at', header: 'Создан' },
  { id: 'actions', header: '' },
]

const errorText = computed(() => apiErrorMessage(error.value))
</script>
