export default {
  '*.{vue,ts,js,json,yml,yaml,md}': ['eslint --fix'],
  // функция, а не строка: проверка типов один раз на весь проект, без списка файлов
  '*.{vue,ts}': () => 'nuxt typecheck',
}
