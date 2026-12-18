---
name: nuxt-commit-checks
description: >
  Проверка кода при коммите во фронте на Nuxt: husky (pre-commit → lint-staged,
  commit-msg → commitlint), lint-staged (eslint --fix по изменённым файлам, vue-tsc --noEmit на весь
  проект), commitlint (Conventional Commits, заголовок ≤150), ESLint на @antfu/eslint-config
  (stylistic, block-order, запрет any/ts-ignore/v-html, запрет $fetch/useFetch/fetch вне
  репозиториев), скрипты lint/type-check, повтор в CI.
  Используй этот скилл ВСЕГДА когда задача касается: настройки husky, lint-staged, commitlint,
  eslint.config, правил линтера, формата кода (точки с запятой, кавычки), проверки типов,
  сообщения коммита, пре-коммит хуков, CI-проверок фронта.
  Триггеры: husky, lint-staged, commitlint, eslint, antfu, vue-tsc, type-check, pre-commit,
  commit-msg, conventional commits, prettier.
---

# Проверка при коммите: husky + lint-staged + commitlint

Два хука: `pre-commit` — ESLint с автоисправлением по изменённым файлам и
`vue-tsc` по всему проекту; `commit-msg` — формат сообщения (Conventional Commits). Ошибка в
любом — коммит не проходит. `--no-verify` — только в аварии, с исправлением следующим коммитом.

```bash
pnpm add -D husky lint-staged eslint @antfu/eslint-config @commitlint/cli @commitlint/config-conventional typescript vue-tsc
pnpm exec husky init
```

```jsonc
// package.json
"scripts": {
  "postinstall": "nuxt prepare",
  "prepare": "husky",
  "lint": "eslint .",
  "type-check": "vue-tsc --noEmit"
}
```

```sh
# .husky/pre-commit
npx lint-staged
```

```sh
# .husky/commit-msg
npx --no-install commitlint --edit "$1"
```

```js
// lint-staged.config.mjs
export default {
  '*.{vue,ts,js,json,yml,yaml,md}': ['eslint --fix'],
  // функция, а не строка: vue-tsc запускается один раз на весь проект, без списка файлов
  '*.{vue,ts}': () => 'vue-tsc --noEmit',
}
```

```js
// commitlint.config.js
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'header-max-length': [2, 'always', 150],
    'body-max-line-length': [0, 'always'],
    'footer-max-line-length': [0, 'always'],
  },
}
```

```js
// eslint.config.js
import antfu from '@antfu/eslint-config'

export default antfu(
  {
    vue: {
      overrides: {
        'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
        'vue/max-attributes-per-line': ['error', { singleline: 2 }],
        'vue/define-macros-order': ['error', { order: ['defineProps', 'defineEmits', 'defineModel'] }],
        'vue/no-v-html': 'error',
      },
    },
    typescript: {
      overrides: {
        'ts/no-explicit-any': 'error',
        'ts/ban-ts-comment': 'error',
      },
    },
    stylistic: {
      indent: 2,
      quotes: 'single',
      semi: false, // в существующем проекте — его значение
      overrides: { 'style/brace-style': ['error', '1tbs', { allowSingleLine: true }] },
    },
    rules: {
      'node/prefer-global/process': 'off',
      'no-console': ['warn', { allow: ['info', 'error', 'warn'] }],
    },
  },
  {
    // URL API — только в репозиториях и клиенте (FSD: 'app/entities/*/api/**', 'app/shared/api/**')
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/repositories/**', 'app/plugins/fetch/**'],
    rules: {
      'no-restricted-globals': ['error',
        { name: '$fetch', message: 'Запросы — через репозиторий (app/repositories)' },
        { name: 'useFetch', message: 'Запросы — через репозиторий (app/repositories)' },
        { name: 'fetch', message: 'Запросы — через репозиторий (app/repositories)' },
      ],
    },
  },
)
```

- Сообщение коммита — Conventional Commits: `feat: …`, `fix: …`, `refactor: …`, `chore: …`,
  с областью по желанию (`feat(cart): …`); заголовок ≤ 150 символов, одна логическая правка.
- Prettier не нужен: формат держит ESLint (`stylistic`).
- CI повторяет то же: `pnpm lint && pnpm type-check && pnpm build` — хук можно обойти, CI нет.
- Свои проверки добавляются строкой в `lint-staged.config.mjs` (например, проверка
  числа DOM-узлов изменённых компонентов).
