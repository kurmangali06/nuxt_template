<template>
  <UApp>
    <div class="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 class="text-3xl font-semibold">
        {{ error.statusCode }}
      </h1>
      <p class="text-muted">
        {{ error.statusMessage || 'Что-то пошло не так' }}
      </p>
      <UButton label="На главную" @click="clearError({ redirect: '/' })" />
    </div>
  </UApp>
</template>

<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{ error: NuxtError }>()
</script>
