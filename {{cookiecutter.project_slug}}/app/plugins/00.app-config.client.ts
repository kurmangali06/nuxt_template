/**
 * Настройки стенда: `/config.js` (`window.__APP_CONFIG__`) поверх значений сборки (`NUXT_PUBLIC_*`).
 * На сервере `config.js` отдаёт бэкенд из своих env — стенды меняются без пересборки.
 * Переопределяются только ключи, которые уже есть в `runtimeConfig.public`; пустая строка
 * не переопределяет. Плагин идёт первым (`enforce: 'pre'`).
 */
export default defineNuxtPlugin({
  name: 'app-config',
  enforce: 'pre',
  setup() {
    const fromServer = (window as { __APP_CONFIG__?: unknown }).__APP_CONFIG__
    if (!fromServer || typeof fromServer !== 'object')
      return

    const config = useRuntimeConfig().public as Record<string, unknown>
    for (const [key, value] of Object.entries(fromServer as Record<string, unknown>)) {
      if (!(key in config) || typeof value !== 'string' || value === '')
        continue
      config[key] = typeof config[key] === 'boolean'
        ? value === 'true'
        : value
    }
  },
})
