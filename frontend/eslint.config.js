import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Слои: app → pages → features → entities → shared. Импорт идёт только вниз
// и только через публичный index.ts модуля (см. docs/architecture.md, раздел 5).
const layerRule = (forbidden) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        ...forbidden.map((layer) => ({
          group: [`@/${layer}/*`],
          message: `Слой не может импортировать ${layer}.`,
        })),
        { group: ['@/*/*/*/**', '!@/shared/**'], message: 'Импортируйте модуль через его index.ts.' },
      ],
    },
  ],
});

export default tseslint.config(
  { ignores: ['dist', 'public/mockServiceWorker.js', 'playwright-report', 'test-results'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  { files: ['src/pages/**'], rules: layerRule(['app']) },
  { files: ['src/features/**'], rules: layerRule(['app', 'pages']) },
  { files: ['src/entities/**'], rules: layerRule(['app', 'pages', 'features']) },
  { files: ['src/shared/**'], rules: layerRule(['app', 'pages', 'features', 'entities']) },
);
