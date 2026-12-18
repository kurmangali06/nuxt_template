<template>
  <div class="py-16 text-center">
    <UAlert
      v-if="errorText"
      color="error"
      icon="i-lucide-circle-alert"
      title="Не удалось войти"
      :description="errorText"
    />
    <p v-else class="text-muted">
      Выполняется вход…
    </p>
  </div>
</template>

<script setup lang="ts">
const { $auth } = useNuxtApp()
const errorText = ref('')

// возврат с сервера входа: обмен кода на токены, затем — туда, откуда ушли на вход
try {
  const returnTo = await $auth.handleCallback()
  await navigateTo(returnTo, { replace: true })
} catch (err) {
  errorText.value = err instanceof Error
    ? err.message
    : String(err)
}
</script>
