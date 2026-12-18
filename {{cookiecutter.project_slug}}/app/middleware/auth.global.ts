/** Все страницы — после входа, кроме /auth/callback. Вход выключен — пускаем всех. */
export default defineNuxtRouteMiddleware(async (to) => {
  const { $auth } = useNuxtApp()
  if (!$auth.enabled || to.path === '/auth/callback')
    return
  if (!(await $auth.isAuthenticated())) {
    await $auth.login({ returnTo: to.fullPath })
    return abortNavigation()
  }
})
