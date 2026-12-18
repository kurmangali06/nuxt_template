import antfu from '@antfu/eslint-config'

export default antfu(
  {
    ignores: ['public/config.js'],
    vue: {
      overrides: {
        'vue/block-order': [
          'error',
          {
            order: ['template', 'script', 'style'],
          },
        ],
        'vue/max-attributes-per-line': [
          'error',
          { singleline: 2 },
        ],
        'vue/define-macros-order': [
          'error',
          {
            order: ['defineProps', 'defineEmits', 'defineModel'],
          },
        ],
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
      semi: false,
      overrides: {
        'style/brace-style': [
          'error',
          '1tbs',
          { allowSingleLine: true },
        ],
      },
    },
    rules: {
      'node/prefer-global/process': 'off',
      'no-console': [
        'warn',
        {
          allow: ['info', 'error', 'warn'],
        },
      ],
    },
  },
  {
    // URL API — только в репозиториях и клиенте API
    files: ['app/**/*.{ts,vue}'],
    ignores: ['app/repositories/**', 'app/plugins/fetch/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: '$fetch', message: 'Запросы — через репозиторий (app/repositories)' },
        { name: 'useFetch', message: 'Запросы — через репозиторий (app/repositories)' },
        { name: 'fetch', message: 'Запросы — через репозиторий (app/repositories)' },
      ],
    },
  },
)
