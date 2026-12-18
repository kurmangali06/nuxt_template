<template>
  <div class="space-y-2">
    <UButton
      to="/"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="ghost"
      label="Назад"
    />
    <h1 class="text-xl font-semibold">
      {{ item?.name }}
    </h1>
    <p class="text-muted">
      Создан: {{ item?.created_at }}
    </p>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()

// await — здесь, в setup страницы: карточка нужна до рендера (404, заголовок)
const { data: item, error } = await useItem(() => route.params.id as string)
if (error.value?.statusCode === 404)
  throw createError({ statusCode: 404, statusMessage: 'Не найдено' })

useHead({
  title: () => item.value?.name ?? '',
})
</script>
