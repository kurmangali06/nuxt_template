import { UserManager, WebStorageStateStore } from 'oidc-client-ts'

/** Вход по OIDC (Code + PKCE). Пустой `oidcIssuer` — вход выключен, запросы без токена. */
export interface AuthService {
  enabled: boolean
  isAuthenticated: () => Promise<boolean>
  getToken: () => Promise<string | null>
  /** Обновить токен (refresh token); не вышло — бросает. */
  refresh: () => Promise<void>
  login: (opts?: { returnTo?: string }) => Promise<void>
  logout: () => Promise<void>
  /** Завершить вход на /auth/callback; возвращает, куда вернуться. */
  handleCallback: () => Promise<string>
}

export default defineNuxtPlugin({
  name: 'auth',
  dependsOn: ['app-config'],
  setup() {
    const { oidcIssuer, oidcClientId, oidcScope } = useRuntimeConfig().public
    const manager = oidcIssuer && oidcClientId
      ? new UserManager({
          authority: oidcIssuer,
          client_id: oidcClientId,
          scope: oidcScope,
          redirect_uri: `${window.location.origin}/auth/callback`,
          post_logout_redirect_uri: window.location.origin,
          // токены — в sessionStorage: закрыл вкладку — вышел
          userStore: new WebStorageStateStore({ store: window.sessionStorage }),
        })
      : null

    const auth: AuthService = {
      enabled: manager !== null,
      async isAuthenticated() {
        const user = await manager?.getUser()
        return Boolean(user && !user.expired)
      },
      async getToken() {
        const user = await manager?.getUser()
        return user && !user.expired
          ? user.access_token
          : null
      },
      async refresh() {
        if (!manager)
          throw new Error('Вход выключен')
        await manager.signinSilent()
      },
      async login({ returnTo = '/' } = {}) {
        await manager?.signinRedirect({
          state: { returnTo },
        })
      },
      async logout() {
        await manager?.signoutRedirect()
      },
      async handleCallback() {
        if (!manager)
          return '/'
        const user = await manager.signinRedirectCallback()
        const state = user.state as { returnTo?: string } | undefined
        return state?.returnTo ?? '/'
      },
    }

    return {
      provide: { auth },
    }
  },
})
