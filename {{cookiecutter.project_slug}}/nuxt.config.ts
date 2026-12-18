// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // SPA за авторизацией — SSR не нужен; сборка — nuxt generate
  ssr: false,
  devtools: { enabled: false },
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  // шрифты не тянем из сети (системные — main.css), иконки lucide — в бандле, без iconify API
  ui: { fonts: false },
  icon: {
    clientBundle: { scan: true },
  },
  app: {
    head: {
      title: '{{ cookiecutter.project_name }}',
      htmlAttrs: { lang: 'ru' },
      // настройки стенда с сервера (window.__APP_CONFIG__) — раньше бандла,
      // см. app/plugins/00.app-config.client.ts
      script: [
        { src: '/config.js' },
      ],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
    },
  },
  // только явные публичные ключи — их видит пользователь; значения сборки — NUXT_PUBLIC_*
  runtimeConfig: {
    public: {
      apiBase: '{{ cookiecutter.api_base }}',
      oidcIssuer: '',
      oidcClientId: '',
      oidcScope: 'openid profile email',
    },
  },
  sourcemap: { client: false },
  nitro: {
    // .br/.gz рядом с файлами сборки — сервер отдаёт их по Accept-Encoding
    compressPublicAssets: { gzip: true, brotli: true },
    devProxy: {
      '{{ cookiecutter.api_base }}': {
        target: process.env.DEV_API_TARGET || '{{ cookiecutter.dev_api_target }}',
        changeOrigin: true,
      },
    },
  },
})
