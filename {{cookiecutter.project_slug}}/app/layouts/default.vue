<template>
  <div class="min-h-screen">
    <header class="flex items-center justify-between border-b border-default px-6 py-3">
      <NuxtLink to="/" class="font-semibold">
        {{ appConfig.title }}
      </NuxtLink>
      <UButton
        v-if="$auth.enabled"
        icon="i-lucide-log-out"
        color="neutral"
        variant="ghost"
        label="Выйти"
        @click="$auth.logout()"
      />
    </header>
    <main class="mx-auto max-w-5xl p-6">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
const appConfig = useAppConfig()
</script>
