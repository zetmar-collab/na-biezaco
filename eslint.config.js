import js from '@eslint/js';
import globals from 'globals';
export default [
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.wrangler/**'] },
  js.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node, ...globals.serviceworker } },
    rules: { 'no-control-regex': 'off', 'no-unused-vars': ['error', { caughtErrors: 'none' }] },
  },
];
